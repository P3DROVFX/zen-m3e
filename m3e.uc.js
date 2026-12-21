// M3 Expressive for Zen — optional runtime helper.
//
// The theme works without this script: matugen writes colors.css next to chrome.css
// and the scheme is chosen in CSS. The script adds:
//  * Floating search: localised sections, last visit dates, clear and slide-out.
//  * Live palette: when colors.css (matugen) or quickshell's colors.json (built-in /
//    custom JSON themes, overrides, intense boost) changes, it is loaded into the window
//    as an author sheet at once, instead of on the next restart. A stat every few seconds,
//    skipped while the window is hidden.
//  * Browser pages: about: pages and selected text everywhere take the window's palette,
//    light/dark and glass (content.css), live.
//  * Popup motion: popups get [m3e-open] while open so their content can spring in;
//    context menus grow from the click point.
//  * Translations panel: a swap button between the two languages.
//  * Scroll edges: tab and search lists get [m3e-at-start]/[m3e-at-end]/[m3e-scrolled] so its
//    edges fade only where there is something hidden (the shell's top/bottom gradient).
//  * Media cards: the Media Session artwork of each playing tab becomes its card's
//    background (--m3e-media-art), like Android's media player.
//  * Folder rows: each folder header gets [m3e-count] and up to three favicons as CSS
//    variables, so a closed folder previews what it holds.

(() => {
  "use strict";

  if (window.__m3eLoaded) return;
  window.__m3eLoaded = true;

  const isWindows = Services.appinfo.OS === "WINNT";
  const PREF_PATH = "m3e.colors-path";
  const POLL_MS = 2500;

  const utils = window.windowUtils;
  let sheetURI = null;
  let lastSource = null;
  let lastMtime = -1;
  let timer = 0;

  const COLOR_ROLES = [
    "primary", "on_primary", "primary_container", "on_primary_container",
    "primary_fixed", "primary_fixed_dim", "on_primary_fixed", "on_primary_fixed_variant",
    "secondary", "on_secondary", "secondary_container", "on_secondary_container",
    "tertiary", "on_tertiary", "tertiary_container", "on_tertiary_container",
    "error", "on_error", "error_container", "on_error_container",
    "background", "on_background",
    "surface", "surface_dim", "surface_bright",
    "surface_container_lowest", "surface_container_low", "surface_container",
    "surface_container_high", "surface_container_highest",
    "on_surface", "surface_variant", "on_surface_variant",
    "outline", "outline_variant",
    "inverse_surface", "inverse_on_surface", "inverse_primary",
    "shadow", "scrim",
  ];
  const HEX_RE = /^#[0-9a-f]{6}$/i;

  function defaultCssPath() {
    const chrome = Services.dirsvc.get("UChrm", Ci.nsIFile).path;
    return PathUtils.join(chrome, "sine-mods", "m3-expressive", "colors.css");
  }

  function shellJsonPath() {
    let state = "";
    try {
      state = Services.env.get("XDG_STATE_HOME").trim();
    } catch {}
    if (!state) {
      state = PathUtils.join(Services.dirsvc.get("Home", Ci.nsIFile).path, ".local", "state");
    }
    return PathUtils.join(state, "quickshell", "user", "generated", "colors.json");
  }

  async function statFile(path) {
    try {
      if (!(await IOUtils.exists(path))) return null;
      const { lastModified } = await IOUtils.stat(path);
      return { path, lastModified };
    } catch {
      return null;
    }
  }

  async function pickSource() {
    let pref = "";
    try {
      pref = Services.prefs.getStringPref(PREF_PATH, "").trim();
    } catch {}
    if (pref) {
      const path = /^~[\\/]/.test(pref)
        ? PathUtils.join(Services.dirsvc.get("Home", Ci.nsIFile).path, pref.slice(2))
        : pref;
      const info = await statFile(path);
      return info ? { ...info, isJson: /\.json$/i.test(path), isDefaultCss: false } : null;
    }
    const [cssInfo, jsonInfo] = await Promise.all([
      statFile(defaultCssPath()),
      isWindows ? null : statFile(shellJsonPath()),
    ]);
    // Quickshell writes colors.json for every theme (matugen wallpaper schemes, built-in
    // defaults/themes/*.json, custom user themes, overrides and intense boost), whereas
    // matugen only writes colors.css on wallpaper/seed runs. Use whichever is fresher.
    if (jsonInfo && (!cssInfo || jsonInfo.lastModified > cssInfo.lastModified)) {
      return { ...jsonInfo, isJson: true, isDefaultCss: false };
    }
    if (cssInfo) {
      return { ...cssInfo, isJson: false, isDefaultCss: true };
    }
    return null;
  }

  function isDarkHex(hex) {
    if (!HEX_RE.test(hex)) return true;
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (Math.max(r, g, b) + Math.min(r, g, b)) / 510 < 0.5;
  }

  function cssFromJson(text) {
    const data = JSON.parse(text);
    const bg = typeof data.background === "string" ? data.background.trim()
      : typeof data.surface === "string" ? data.surface.trim() : "";
    const mode = typeof data.darkmode === "boolean"
      ? (data.darkmode ? "dark" : "light")
      : (isDarkHex(bg) ? "dark" : "light");
    const lines = [":root {", `  --m3e-scheme: ${mode};`];
    let count = 0;
    for (const role of COLOR_ROLES) {
      const val = typeof data[role] === "string" ? data[role].trim() : "";
      if (!HEX_RE.test(val)) continue;
      const cssRole = role.replaceAll("_", "-");
      lines.push(`  --m3-light-${cssRole}: ${val};`);
      lines.push(`  --m3-dark-${cssRole}: ${val};`);
      lines.push(`  --m3-${cssRole}: ${val};`);
      count++;
    }
    if (!count) return "";
    lines.push("}");
    return lines.join("\n");
  }

  function unloadSheet() {
    if (!sheetURI) return;
    try {
      utils.removeSheetUsingURIString(sheetURI, utils.AUTHOR_SHEET);
    } catch {}
    sheetURI = null;
  }

  async function refresh() {
    try {
      const src = await pickSource();
      if (!src) {
        unloadSheet();
        lastSource = null;
        lastMtime = -1;
        return;
      }
      if (src.path === lastSource && src.lastModified === lastMtime) return;
      if (lastMtime === -1 && src.isDefaultCss) {
        // On the first pass the file is the same one chrome.css already imported.
        lastSource = src.path;
        lastMtime = src.lastModified;
        return;
      }

      const raw = await IOUtils.readUTF8(src.path);
      const css = src.isJson ? cssFromJson(raw) : raw;
      if (!css) return;

      const next = "data:text/css;charset=utf-8," + encodeURIComponent(css);
      utils.loadSheetUsingURIString(next, utils.AUTHOR_SHEET);
      unloadSheet();
      sheetURI = next;
      lastSource = src.path;
      lastMtime = src.lastModified;
    } catch (e) {
      console.warn("[M3E] could not load palette:", e);
    }
  }

  // Pages. The window's computed tokens already account for the palette file, the scheme
  // preference, the system's light/dark and glass, so they are copied as they are. One
  // sheet serves every window and content process; it is replaced only when it changes.
  const sheets = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);
  const PAGE_TOKENS = [
    ...COLOR_ROLES.map((r) => "--m3-" + r.replaceAll("_", "-")),
    "--m3e-scheme", "--m3e-page", "--m3e-page-card", "--m3e-page-field", "--m3e-page-header",
  ];
  // Never about:blank or about:srcdoc: those are frames inside websites. Same list as
  // src/content/pages.css.
  const PAGES = 'regexp("about:(?!blank|srcdoc|reader|devtools|debugging|privatebrowsing|welcome|mozilla).*")';
  let pageRules = null;
  let pageSheet = null;

  function dropPageSheet(uri) {
    if (uri && sheets.sheetRegistered(uri, sheets.USER_SHEET)) sheets.unregisterSheet(uri, sheets.USER_SHEET);
  }

  async function syncPages() {
    try {
      if (pageRules === null) {
        pageRules = await IOUtils.readUTF8(PathUtils.join(PathUtils.parent(defaultCssPath()), "content.css"));
      }
      const style = getComputedStyle(document.documentElement);
      const value = (name) => style.getPropertyValue(name).trim();
      const primary = value("--m3-primary");
      if (!primary) return;
      const tokens = PAGE_TOKENS.map((name) => `${name}: ${value(name)};`).join("\n");
      // Websites only get the highlight colour, as a plain value and without !important: a
      // site's own ::selection wins and no variable of ours is visible to it. It is a tint
      // that leaves the text colour alone, so it reads on light and dark sites, and on
      // sites that set only the background.
      const css = `@media not (forced-colors: active) {
::selection { background-color: color-mix(in srgb, ${primary} 45%, transparent); }
@-moz-document ${PAGES}, url-prefix("chrome://browser/content/preferences/dialogs/") {
:root {
${tokens}
}
}
}
${pageRules}`;
      const uri = Services.io.newURI("data:text/css;charset=utf-8," + encodeURIComponent(css));
      if (pageSheet?.equals(uri)) return;
      if (!sheets.sheetRegistered(uri, sheets.USER_SHEET)) sheets.loadAndRegisterSheet(uri, sheets.USER_SHEET);
      dropPageSheet(pageSheet);
      pageSheet = uri;
    } catch (e) {
      console.warn("[M3E] could not theme browser pages:", e);
    }
  }

  function schedule() {
    clearTimeout(timer);
    // A hidden window skips the stat but keeps the (idle) timer: some compositors map
    // the window without ever sending visibilitychange.
    timer = setTimeout(() => (document.hidden ? Promise.resolve() : refresh().then(syncPages)).then(schedule), POLL_MS);
  }

  const isPopup = (el) => el?.localName === "menupopup" || el?.localName === "panel";

  // Context menus scale up from the click. A menu opened at the pointer (no anchor, not
  // a submenu or a list's dropdown) gets [m3e-point] and its content box grows from
  // 0.8 with a short, shallow fade. This runs here rather than in CSS: Sine loads the
  // mod as a user sheet, and Gecko ignores ::part() there, so the stylesheet can't reach
  // the popup's content box. The animation starts at once with the menu's usual corner
  // (top-left) as origin; on the first frame, when the popup is laid out but not yet
  // painted, the origin moves to the click point inside it (clamped to its box: near a
  // screen edge Gecko flips or slides the menu).
  const isPointMenu = (p) =>
    p.localName === "menupopup" && !p.anchorNode && !["menu", "menulist"].includes(p.parentNode?.localName);
  const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const ms = (v) => (v.endsWith("ms") ? parseFloat(v) : parseFloat(v) * 1000) || 0;
  function clickPoint(e, popup) {
    if (e.screenX || e.screenY) return [e.screenX, e.screenY];
    // Page menus are opened from a synthetic event without coordinates; the content
    // process's click is still on nsContextMenu while popupshowing is dispatched.
    const c = popup.id === "contentAreaContextMenu" && window.nsContextMenu?.contentData?.context;
    if (c && Number.isFinite(c.screenXDevPx)) {
      return [c.screenXDevPx / window.devicePixelRatio, c.screenYDevPx / window.devicePixelRatio];
    }
    return null;
  }
  const menuAnimations = new WeakMap();
  const stopGrow = (popup) => {
    for (const a of menuAnimations.get(popup) ?? []) a.cancel();
    menuAnimations.delete(popup);
  };
  function growFromPoint(popup, [sx, sy]) {
    const content = popup.shadowRoot?.querySelector('[part~="content"]');
    if (!content) return;
    stopGrow(popup);
    content.style.transformOrigin = popup.matches(":-moz-locale-dir(rtl)") ? "100% 0" : "0 0";
    const grow = ms(token("--m3e-d-fast"));
    if (grow) {
      menuAnimations.set(popup, [
        content.animate([{ transform: "scale(0.8)" }, { transform: "none" }], {
          duration: grow, easing: token("--m3e-spatial") || "ease-out",
        }),
        content.animate([{ opacity: 0.5 }, { opacity: 1 }], {
          duration: ms(token("--m3e-d-effects")), easing: token("--m3e-effects") || "ease-out",
        }),
      ]);
    }
    requestAnimationFrame(() => {
      if (!popup.hasAttribute("m3e-point")) return;
      const box = content.getBoundingClientRect();
      const clamp = (v, max) => Math.round(Math.min(Math.max(v, 0), max));
      const x = clamp(sx - window.mozInnerScreenX - box.x, box.width);
      const y = clamp(sy - window.mozInnerScreenY - box.y, box.height);
      content.style.transformOrigin = `${x}px ${y}px`;
    });
  }

  const onPopupShowing = (e) => {
    const popup = e.target;
    if (!isPopup(popup)) return;
    popup.setAttribute("m3e-open", "");
    const point = isPointMenu(popup) && clickPoint(e, popup);
    if (point) {
      popup.setAttribute("m3e-point", "");
      growFromPoint(popup, point);
    }
    if (popup.id === "full-page-translations-panel") setupTranslations(popup);
  };
  const onPopupHidden = (e) => {
    const popup = e.target;
    if (!isPopup(popup)) return;
    popup.removeAttribute("m3e-open");
    if (popup.hasAttribute("m3e-point")) {
      popup.removeAttribute("m3e-point");
      stopGrow(popup);
    }
  };

  // Translations panel: a swap button between the two language pills. It drives the
  // panel through its own menulists and command handlers, so telemetry, the remembered
  // target language and the Translate button's state stay Firefox's.
  const TR = "full-page-translations-panel";
  function setupTranslations(panel) {
    const from = document.getElementById(`${TR}-from`);
    const to = document.getElementById(`${TR}-to`);
    if (!from || !to) return;
    // The chevron moves to the caption; the menulist's own dropmarker is in its shadow
    // tree, out of the stylesheet's reach (no ::part() in user sheets).
    for (const list of [from, to]) {
      list.shadowRoot?.querySelector("dropmarker")?.style.setProperty("display", "none", "important");
    }
    let swap = document.getElementById("m3e-translations-swap");
    if (!swap) {
      swap = document.createXULElement("toolbarbutton");
      swap.id = "m3e-translations-swap";
      swap.setAttribute("tooltiptext", "Swap languages");
      swap.setAttribute("aria-label", "Swap languages");
      swap.setAttribute("tabindex", "0");
      swap.setAttribute("closemenu", "none"); // a panel closes on any other toolbarbutton
      swap.addEventListener("command", () => swapLanguages(from, to, swap));
      from.after(swap);
      panel.addEventListener("command", () => requestAnimationFrame(() => updateSwap(from, to, swap)));
    }
    // The lists are filled while the panel opens; check once they are.
    requestAnimationFrame(() => updateSwap(from, to, swap));
  }
  const itemFor = (list, value) =>
    value ? list.menupopup?.querySelector(`menuitem[value="${CSS.escape(value)}"]`) : null;
  function updateSwap(from, to, swap) {
    swap.toggleAttribute("disabled", !(itemFor(to, from.value) && itemFor(from, to.value)));
  }
  function swapLanguages(from, to, swap) {
    const a = from.value, b = to.value;
    const intoFrom = itemFor(from, b), intoTo = itemFor(to, a);
    if (!intoFrom || !intoTo) return;
    from.value = b;
    to.value = a;
    intoFrom.doCommand();
    intoTo.doCommand();
    swap.toggleAttribute("m3e-swapped");
  }

  // Scroll edges of the tab and search lists. One rAF per burst of scroll events, and an
  // attribute write only when a state flips.
  const EDGE = 2;
  let edgeFrame = 0;
  const pendingEdges = new Set();

  // The list's scrollbar lives in the arrowscrollbox's shadow tree, which mod CSS can't
  // reach (its own sheet sets scrollbar-width/colour). Hide it inline unless asked not to.
  const hideScrollbar = () => !Services.prefs.getBoolPref("m3e.show-sidebar-scrollbar", false);

  function updateEdges(box) {
    const sb = box.scrollbox;
    if (!sb) return;
    // !important: Zen's shadow sheet sets the active space's scrollbar with !important.
    if (hideScrollbar()) {
      if (sb.style.getPropertyPriority("scrollbar-width") !== "important") {
        sb.style.setProperty("scrollbar-width", "none", "important");
      }
    } else if (sb.style.scrollbarWidth) {
      sb.style.removeProperty("scrollbar-width");
    }
    markEdges(box, sb);
  }

  function markEdges(box, sb) {
    const top = sb.scrollTop <= EDGE;
    const end = sb.scrollTop + sb.clientHeight >= sb.scrollHeight - EDGE;
    box.toggleAttribute("m3e-at-start", top);
    box.toggleAttribute("m3e-at-end", end);
    box.toggleAttribute("m3e-scrolled", true);
  }

  function queueEdges(box) {
    if (box?.id !== "urlbar-results" && !box?.classList?.contains("workspace-arrowscrollbox")) return;
    pendingEdges.add(box);
    if (edgeFrame) return;
    edgeFrame = requestAnimationFrame(() => {
      edgeFrame = 0;
      for (const b of pendingEdges) {
        if (b.id === "urlbar-results") markEdges(b, b);
        else updateEdges(b);
      }
      pendingEdges.clear();
    });
  }

  const onScroll = (e) => queueEdges(e.target);
  const onOverflow = (e) => queueEdges(e.target);
  // Tab changes scroll the list programmatically (sometimes after a smooth scroll), so
  // re-check once things settle.
  const onTabsChanged = () => {
    setTimeout(() => {
      for (const b of document.querySelectorAll(".workspace-arrowscrollbox")) queueEdges(b);
    }, 400);
  };

  // Folder previews. Rebuilt in one rAF after any tab/folder change; attribute and
  // property writes only when the value differs.
  let folderFrame = 0;
  const cssURL = (u) => `url("${u.replace(/["\\\n]/g, encodeURIComponent)}")`;

  function updateFolders() {
    folderFrame = 0;
    for (const folder of document.querySelectorAll("zen-folder")) {
      const header = folder.querySelector(":scope > .tab-group-label-container");
      if (!header) continue;
      const tabs = [...folder.querySelectorAll(":scope > .tab-group-container > .tabbrowser-tab:not([zen-empty-tab])")];
      const count = String(tabs.length);
      if (header.getAttribute("m3e-count") !== count) header.setAttribute("m3e-count", count);
      const icons = tabs.map((t) => t.getAttribute("image")).filter(Boolean).slice(0, 3);
      // Each favicon: a 12px icon over a 22px chip with a 2px ring (radial gradient),
      // 15px apart so neighbours overlap by a ring's width. The first one is on top.
      const STEP = 15, CHIP = 22, ICON = 12;
      const ring = "radial-gradient(circle closest-side, var(--m3e-fav-chip) 0 9px, var(--m3e-fav-ring) 9px 11px, transparent 11px)";
      const layers = [], positions = [], sizes = [];
      icons.forEach((icon, i) => {
        const x = i * STEP;
        layers.push(cssURL(icon), ring);
        positions.push(`${x + (CHIP - ICON) / 2}px ${(CHIP - ICON) / 2}px`, `${x}px 0`);
        sizes.push(`${ICON}px ${ICON}px`, `${CHIP}px ${CHIP}px`);
      });
      const vars = {
        "--m3e-fav-layers": layers.join(", "),
        "--m3e-fav-positions": positions.join(", "),
        "--m3e-fav-sizes": sizes.join(", "),
        "--m3e-fav-width": icons.length ? `${CHIP + STEP * (icons.length - 1)}px` : "",
      };
      for (const [name, value] of Object.entries(vars)) {
        if (header.style.getPropertyValue(name) === value) continue;
        if (value) header.style.setProperty(name, value);
        else header.style.removeProperty(name);
      }
    }
  }
  const queueFolders = () => {
    if (!folderFrame) folderFrame = requestAnimationFrame(updateFolders);
  };
  const onTabAttr = (e) => {
    if (e.detail?.changed?.includes("image") && e.target.closest?.("zen-folder")) queueFolders();
  };

  // Media cards. Zen's cards know their tab only internally; a card shows its
  // metadata title, so match it against the tabs' media controllers. Re-evaluated in
  // one rAF whenever the media bar's markup or labels change.
  let mediaFrame = 0;
  function artworkByTitle() {
    const map = new Map();
    for (const tab of gBrowser.tabs) {
      let meta = null;
      try {
        meta = tab.linkedBrowser?.browsingContext?.mediaController?.getMetadata();
      } catch {}
      if (!meta?.title || !meta.artwork?.length) continue;
      const size = (a) => Math.max(...String(a.sizes || "0x0").split(/[x\s]/i).map(Number).filter(Number.isFinite), 0);
      const best = [...meta.artwork].sort((a, b) => size(b) - size(a))[0];
      if (best?.src) map.set(meta.title, best.src);
    }
    return map;
  }
  function updateMedia() {
    mediaFrame = 0;
    const cards = document.querySelectorAll("#zen-media-controls-toolbar .zen-media-card");
    if (!cards.length) return;
    const art = artworkByTitle();
    for (const card of cards) {
      const title = card.querySelector(".zen-media-title")?.getAttribute("value") ||
        card.querySelector(".zen-media-title")?.textContent || "";
      const src = art.get(title);
      const value = src ? cssURL(src) : "";
      if (card.style.getPropertyValue("--m3e-media-art") === value) continue;
      if (value) card.style.setProperty("--m3e-media-art", value);
      else card.style.removeProperty("--m3e-media-art");
      card.toggleAttribute("m3e-has-art", !!value);
    }
  }
  const queueMedia = () => {
    if (!mediaFrame) mediaFrame = requestAnimationFrame(updateMedia);
  };

  const prefObserver = { observe: () => { lastSource = null; lastMtime = -2; refresh().then(syncPages); } };

  // Keep Zen's live rows, result indices, keyboard focus and popup ownership.
  function setupSearch(results) {
    const showSuggestions = "m3e.search-show-suggestions";
    const bar = document.getElementById("urlbar");
    const field = bar.inputField;
    const view = results.closest(".urlbarView");
    const input = bar.querySelector(".urlbar-input-container");
    const clear = document.createElementNS("http://www.w3.org/1999/xhtml", "button");
    clear.className = "m3e-clear";
    clear.type = "button";
    clear.tabIndex = -1;
    input.append(clear);
    clear.addEventListener("mousedown", e => e.preventDefault());
    clear.addEventListener("click", e => {
      e.stopPropagation();
      if (field.value) bar.search("");
      else bar.view.close();
    });

    const locale = Services.locale.appLocaleAsBCP47;
    const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    const date = new Intl.DateTimeFormat(locale, { dateStyle: "short" });
    function visited(value) {
      const then = new Date(value);
      if (!Number.isFinite(then.getTime())) return "";
      const today = new Date();
      const days = Math.round((then.setHours(0, 0, 0, 0) - today.setHours(0, 0, 0, 0)) / 86400000);
      return days < -30 ? date.format(then) : relative.format(days, "day");
    }

    const labels = {};
    let enter = "↵";
    try {
      enter = Services.strings.createBundle("chrome://global-platform/locale/platformKeys.properties")
        .GetStringFromName("VK_RETURN");
    } catch {}
    const strings = {
      history: "urlbar-search-mode-history",
      bookmarks: "urlbar-search-mode-bookmarks", tabs: "sidebar-opentabs-title",
      clear: "trustpanel-clear-cookies-subview-button-clear", close: "urlbar-searchmode-exit-button2",
    };
    document.l10n.formatMessages(Object.values(strings).map(id => ({ id }))).then(messages => {
      Object.keys(strings).forEach((key, i) => {
        labels[key] = messages[i]?.value || messages[i]?.attributes?.[0]?.value;
      });
      update();
    });

    let active = false, expanded = false, value = "", scroll = 0, exit, engine;
    function updateSearchLabel(name) {
      if (!name || name === engine) return;
      engine = name;
      document.l10n.formatMessages([{ id: "urlbar-group-search-suggestions", args: { engine } }])
        .then(([message]) => {
          if (name !== engine) return;
          labels.search = message?.attributes?.[0]?.value;
          update();
        });
    }
    // Do not let the arrows pick invisible top sites before the first query.
    window.addEventListener("keydown", e => {
      if (active && !expanded && e.target === field && !e.isComposing &&
          !e.altKey && !e.ctrlKey && !e.metaKey && ["ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    function annotate(row, attr, text) {
      if (!text) row.removeAttribute(attr);
      else if (row.getAttribute(attr) !== text) row.setAttribute(attr, text);
    }

    function update() {
      active = bar.matches('[zen-floating-urlbar="true"][open]');
      if (!active) {
        value = "";
        scroll = 0;
        view.inert = false;
        bar.removeAttribute("m3e-quiet");
        return;
      }
      value = field.value;
      expanded = Services.prefs.getBoolPref(showSuggestions, false) ||
        !!(bar.hasAttribute("usertyping") && bar.view.queryContext?.searchString?.trim());
      view.inert = !expanded;
      bar.toggleAttribute("m3e-quiet", !expanded);
      const title = value ? labels.clear : labels.close;
      if (title && title !== clear.title) clear.title = title;
      if (!expanded) return;
      updateSearchLabel(results.firstElementChild?.result?.payload?.engine ||
        bar.controller?.engineStore?.default?.name);
      let last = "";
      for (const row of results.children) {
        if (row.hidden) continue;
        const type = row.getAttribute("type");
        const kind = row.hasAttribute("rich-suggestion") ? ""
          : type === "switchtab" ? "tabs" : type === "bookmark" ? "bookmarks"
          : type === "search" || row.result?.heuristic ? "search"
          : ["history", "adaptive-history", "semantic-history"].includes(type) ? "history" : "";
        const stamp = row.result?.payload?.lastVisit;
        annotate(row, "m3e-kind", kind);
        annotate(row, "m3e-heading", kind !== last && labels[kind]);
        annotate(row, "m3e-enter", kind === "search" && enter);
        annotate(row, "m3e-when", kind === "history" && stamp && visited(stamp));
        last = kind;
      }
      queueEdges(results);
    }

    // Zen resets the input and removes [open] before hiding its popover.
    // Animate a short-lived, inert frame instead of delaying focus or navigation.
    bar.addEventListener("beforetoggle", e => {
      if (e.target !== bar) return;
      exit?.remove();
      if (e.newState !== "closed" || !active || matchMedia("(prefers-reduced-motion: reduce)").matches ||
          Services.prefs.getBoolPref("m3e.reduced-motion", false)) return;
      const make = (name, parent) => {
        const node = document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        node.className = name;
        parent.append(node);
        return node;
      };
      const frame = exit = make("m3e-search-exit", document.documentElement);
      frame.inert = true;
      frame.setAttribute("aria-hidden", "true");
      const line = make("urlbar-input-container", frame);
      make("m3e-exit-icon", line);
      const text = make("urlbar-input m3e-exit-value", line);
      text.textContent = value;
      text.dataset.placeholder = field.placeholder;
      make("m3e-clear", line);
      if (expanded) {
        const list = results.cloneNode(true);
        list.removeAttribute("id");
        for (const node of list.querySelectorAll("[id]")) node.removeAttribute("id");
        for (const node of list.querySelectorAll("img:not([src^='page-icon:'], [src^='chrome:'], [src^='data:'])")) node.removeAttribute("src");
        frame.append(list);
        list.scrollTop = scroll;
      }
      const remove = () => {
        frame.remove();
        if (exit === frame) exit = null;
      };
      frame.addEventListener("animationend", event => {
        if (event.target === frame) remove();
      });
      // Also clean up when a preference change cancels the animation.
      setTimeout(remove, 350);
    });
    results.addEventListener("scroll", () => { scroll = results.scrollTop; }, { passive: true });
    new ResizeObserver(([entry]) => {
      bar.style.setProperty("--m3e-list-height", entry.contentRect.height + "px");
      queueEdges(results);
    }).observe(results);
    const observer = new MutationObserver(update);
    observer.observe(bar, { attributes: true, attributeFilter: ["open", "zen-floating-urlbar", "usertyping"] });
    observer.observe(results, { subtree: true, childList: true, attributes: true,
      attributeFilter: ["type", "hidden", "stale", "selected", "has-url"] });
    field.addEventListener("input", update);
    const prefObserver = { observe: update };
    Services.prefs.addObserver(showSuggestions, prefObserver);
    window.addEventListener("unload", () => Services.prefs.removeObserver(showSuggestions, prefObserver), { once: true });
    update();
  }

  function init() {
    refresh().then(syncPages).then(schedule);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refresh().then(syncPages).then(schedule);
    });
    window.addEventListener("popupshowing", onPopupShowing, true);
    window.addEventListener("popuphidden", onPopupHidden, true);
    const results = document.getElementById("urlbar-results");
    if (results) {
      try { setupSearch(results); } catch (e) { console.warn("[M3E] Search unavailable", e); }
    }
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("overflow", onOverflow, true);
    window.addEventListener("underflow", onOverflow, true);
    window.addEventListener("scrollend", onScroll, { capture: true, passive: true });
    for (const type of ["TabSelect", "TabOpen", "TabClose", "TabPinned", "TabUnpinned", "ZenWorkspaceChanged"]) {
      window.addEventListener(type, onTabsChanged);
    }
    onTabsChanged();
    for (const type of ["TabOpen", "TabClose", "TabMove", "TabGrouped", "TabUngrouped", "TabPinned", "TabUnpinned", "TabGroupCreate", "TabGroupRemoved", "ZenWorkspaceChanged"]) {
      window.addEventListener(type, queueFolders);
    }
    window.addEventListener("TabAttrModified", onTabAttr);
    const mediaBar = document.getElementById("zen-media-controls-toolbar");
    if (mediaBar) {
      new MutationObserver(queueMedia).observe(mediaBar, {
        childList: true, subtree: true, attributes: true, attributeFilter: ["value", "hidden", "class"],
      });
    }
    setTimeout(queueFolders, 1500);
    Services.prefs.addObserver(PREF_PATH, prefObserver);
    Services.prefs.addObserver("m3e.show-sidebar-scrollbar", onTabsChanged);
    window.addEventListener("unload", () => {
      clearTimeout(timer);
      Services.prefs.removeObserver(PREF_PATH, prefObserver);
      Services.prefs.removeObserver("m3e.show-sidebar-scrollbar", onTabsChanged);
      if (![...Services.wm.getEnumerator("navigator:browser")].some((w) => w !== window)) dropPageSheet(pageSheet);
    }, { once: true });
  }

  if (document.readyState === "complete") init();
  else window.addEventListener("load", init, { once: true });
})();
