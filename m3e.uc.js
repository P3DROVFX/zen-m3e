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
//  * Picker: palettes (presets, your own, or from a colour), light/dark and corners.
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
  let sheetType = utils.AUTHOR_SHEET;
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

  // ---------------------------------------------------------------- Palettes
  // m3e.palette: "" follows matugen / the shell (or the built-in palette), a preset's id
  // (palettes.json), or "user:<file>" for a palette in <profile>/chrome/m3e-palettes. That
  // folder is outside the mod, so updates and reinstalls leave it alone.
  const PREF_PALETTE = "m3e.palette";
  const PREF_SCHEME = "m3e.scheme";
  const PREF_RADIUS = "m3e.radius";
  const PREF_DESIGNER = "m3e.open-designer";
  let presetCache = null;

  const userPaletteDir = () =>
    PathUtils.join(Services.dirsvc.get("UChrm", Ci.nsIFile).path, "m3e-palettes");

  async function presets() {
    presetCache ??= await IOUtils.readJSON(PathUtils.join(PathUtils.parent(defaultCssPath()), "palettes.json"));
    return presetCache;
  }

  async function userPalettes() {
    const out = {};
    if (!(await IOUtils.exists(userPaletteDir()))) return out;
    for (const path of (await IOUtils.getChildren(userPaletteDir())).sort()) {
      if (!/\.json$/i.test(path)) continue;
      const file = PathUtils.filename(path).replace(/\.json$/i, "");
      try {
        out["user:" + file] = normalisePalette(await IOUtils.readJSON(path), file);
      } catch (e) {
        console.warn(`[M3E] skipped palette ${path}:`, e);
      }
    }
    return out;
  }

  async function paletteById(id) {
    if (!id.startsWith("user:")) return (await presets())[id] ?? null;
    const file = id.slice(5);
    if (/[\\/]/.test(file)) return null;
    return normalisePalette(await IOUtils.readJSON(PathUtils.join(userPaletteDir(), file + ".json")), file);
  }

  // A palette from one colour, without matugen: Material's tones (CIE L*, which is what
  // keeps every on-colour readable) at the seed's hue, with chroma measured in OKLCH.
  const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

  function hexToLch(hex) {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => toLinear(v / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return { c: Math.hypot(A, B), h: Math.atan2(B, A) };
  }

  function lchToLinear(L, c, h) {
    const A = c * Math.cos(h), B = c * Math.sin(h);
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
  }

  function toneHex({ c, h }, tone) {
    const Y = tone > 8 ? ((tone + 16) / 116) ** 3 : tone / 903.3;
    let rgb = [Y, Y, Y];
    for (let chroma = c; chroma > 0.001; chroma *= 0.93) {
      let lo = 0, hi = 1;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        const [r, g, b] = lchToLinear(mid, chroma, h);
        if (0.2126 * r + 0.7152 * g + 0.0722 * b < Y) lo = mid;
        else hi = mid;
      }
      const out = lchToLinear(lo, chroma, h);
      if (out.every((v) => v > -0.0005 && v < 1.0005)) {
        rgb = out;
        break;
      }
    }
    return "#" + rgb.map((v) => Math.round(255 * toGamma(Math.min(1, Math.max(0, v)))).toString(16).padStart(2, "0")).join("");
  }

  function paletteFromSeed(hex, dark) {
    const { c, h } = hexToLch(hex);
    const grey = c < 0.02;
    const p = { c: grey ? c : Math.min(Math.max(c, 0.09), 0.17), h };
    const s = { c: grey ? c : 0.045, h };
    const t = { c: grey ? 0.03 : 0.075, h: h + Math.PI / 3 };
    const n = { c: grey ? 0 : 0.009, h };
    const nv = { c: grey ? 0 : 0.018, h };
    const e = { c: 0.19, h: 0.47 };
    const out = {};
    const accent = (name, k) => {
      out[name] = toneHex(k, dark ? 80 : 40);
      out["on_" + name] = toneHex(k, dark ? 20 : 100);
      out[name + "_container"] = toneHex(k, dark ? 30 : 90);
      out[`on_${name}_container`] = toneHex(k, dark ? 90 : 10);
    };
    accent("primary", p);
    accent("secondary", s);
    accent("tertiary", t);
    accent("error", e);
    const tones = {
      primary_fixed: [p, 90, 90], primary_fixed_dim: [p, 80, 80],
      on_primary_fixed: [p, 10, 10], on_primary_fixed_variant: [p, 30, 30],
      background: [n, 6, 98], on_background: [n, 90, 10],
      surface: [n, 6, 98], surface_dim: [n, 6, 87], surface_bright: [n, 24, 98],
      surface_container_lowest: [n, 4, 100], surface_container_low: [n, 10, 96],
      surface_container: [n, 12, 94], surface_container_high: [n, 17, 92], surface_container_highest: [n, 22, 90],
      on_surface: [n, 90, 10], surface_variant: [nv, 30, 90], on_surface_variant: [nv, 80, 30],
      outline: [nv, 60, 50], outline_variant: [nv, 30, 80],
      inverse_surface: [n, 90, 20], inverse_on_surface: [n, 20, 95], inverse_primary: [p, 40, 80],
      shadow: [n, 0, 0], scrim: [n, 0, 0],
    };
    for (const [role, [k, d, l]] of Object.entries(tones)) out[role] = toneHex(k, dark ? d : l);
    return out;
  }

  // Accepts this mod's and the ii shell's JSON ({role: "#hex"}), {light: {…}, dark: {…}}
  // and matugen's --json output. Role names may be snake_case, kebab-case or camelCase.
  // Only a primary colour is required; missing roles are generated from it.
  function normalisePalette(data, fallbackName) {
    if (!data || typeof data !== "object") throw new Error("not a palette");
    const hexOf = (v) => {
      const text = String(typeof v === "object" && v ? v.hex ?? v.color ?? "" : v ?? "").trim();
      const long = /^#[0-9a-f]{3}$/i.test(text) ? "#" + [...text.slice(1)].map((x) => x + x).join("") : text;
      return HEX_RE.test(long) ? long.toLowerCase() : "";
    };
    const rolesOf = (source) => {
      const roles = {};
      for (const [key, v] of Object.entries(source ?? {})) {
        const role = key.replace(/([a-z])([A-Z])/g, "$1_$2").replaceAll("-", "_").toLowerCase();
        if (COLOR_ROLES.includes(role) && hexOf(v)) roles[role] = hexOf(v);
      }
      return roles;
    };
    const complete = (roles, dark) => {
      if (!roles.primary) return null;
      if (!roles.surface && roles.background) roles.surface = roles.background;
      if (!roles.background && roles.surface) roles.background = roles.surface;
      return { ...paletteFromSeed(roles.primary, dark), ...roles };
    };
    const out = { name: String(data.name || fallbackName).slice(0, 60) };
    let light, dark;
    const colors = data.colors;
    if (data.light || data.dark) [light, dark] = [data.light, data.dark];
    else if (colors?.light || colors?.dark) [light, dark] = [colors.light, colors.dark];
    else if (colors?.primary?.light || colors?.primary?.dark) {
      const pick = (mode) => Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, v?.[mode]]));
      [light, dark] = [pick("light"), pick("dark")];
    } else {
      const roles = rolesOf(colors ?? data);
      const base = roles.surface ?? roles.background;
      if (!base && roles.primary) [light, dark] = [roles, roles];
      else if (isDarkHex(base ?? "")) dark = roles;
      else light = roles;
    }
    light = light && complete(rolesOf(light), false);
    dark = dark && complete(rolesOf(dark), true);
    if (!light && !dark) throw new Error("no primary colour");
    if (light) out.light = light;
    if (dark) out.dark = dark;
    return out;
  }

  // A palette with both schemes only fills in the light and dark roles: the scheme rules in
  // the stylesheet choose between them. One with a single scheme also has to win over a
  // forced or system scheme, hence !important and the doubled selector in a user sheet.
  function cssFromPalette(palette) {
    const both = palette.light && palette.dark;
    const only = palette.dark ? "dark" : "light";
    const lines = [];
    for (const role of COLOR_ROLES) {
      const name = role.replaceAll("_", "-");
      if (both) {
        lines.push(`--m3-light-${name}: ${palette.light[role]} !important;`, `--m3-dark-${name}: ${palette.dark[role]} !important;`);
      } else {
        lines.push(`--m3-${name}: ${palette[only][role]} !important;`);
      }
    }
    if (!both) lines.push(`--m3e-scheme: ${only} !important;`);
    return `:root:root {\n${lines.join("\n")}\n}`;
  }

  // Corners. Sine sets --m3e-radius when its own settings change; setting it here too makes
  // the picker's slider live.
  function applyRadius() {
    const n = parseFloat(Services.prefs.getStringPref(PREF_RADIUS, "1"));
    const value = Number.isFinite(n) ? Math.min(2, Math.max(0, n)) : 1;
    document.documentElement.style.setProperty("--m3e-radius", String(value));
    syncPages();
  }

  // ---------------------------------------------------------------- Picker
  // A modal <dialog>: palettes, light/dark and corners, all applied as you choose.
  const RADIUS_STEPS = ["0", "0.25", "0.5", "0.75", "1", "1.25", "1.5"];
  const RADIUS_NAMES = ["Square", "25%", "50%", "75%", "Default", "125%", "150%"];
  let designer = null;

  function el(tag, props = {}, ...children) {
    const node = document.createElementNS("http://www.w3.org/1999/xhtml", tag);
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      else if (v === true) node.setAttribute(k, "");
      else if (v !== false && v != null) node.setAttribute(k, v);
    }
    node.append(...children);
    return node;
  }

  const setPref = (name, value) => Services.prefs.setStringPref(name, value);

  function buildDesigner() {
    const note = el("p", { class: "m3e-d-note", role: "status" });
    const grid = el("div", { class: "m3e-d-grid", role: "radiogroup", "aria-label": "Palette" });
    const search = el("input", { type: "search", class: "m3e-d-search", placeholder: "Search palettes", "aria-label": "Search palettes", oninput: () => filter() });
    const colour = el("input", { type: "color", value: "#6750a4", "aria-label": "Seed colour" });
    const slider = el("input", { type: "range", min: 0, max: RADIUS_STEPS.length - 1, step: 1, "aria-label": "Corner radius" });
    const sliderValue = el("output");
    const autoScheme = Services.prefs.getStringPref(PREF_SCHEME, "shell") === "shell" || !isWindows ? "shell" : "system";
    const schemes = [[autoScheme, "Auto"], ["light", "Light"], ["dark", "Dark"]].map(([value, label]) =>
      el("button", { type: "button", "data-scheme": value, onclick: () => setPref(PREF_SCHEME, value) }, label));
    let entries = {};

    const say = (text, bad = false) => {
      note.textContent = text;
      note.toggleAttribute("bad", bad);
    };

    async function save(palette, slug) {
      await IOUtils.makeDirectory(userPaletteDir(), { ignoreExisting: true });
      const base = slug.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "palette";
      let name = base;
      for (let i = 2; await IOUtils.exists(PathUtils.join(userPaletteDir(), name + ".json")); i++) name = `${base}-${i}`;
      await IOUtils.writeJSON(PathUtils.join(userPaletteDir(), name + ".json"), palette);
      setPref(PREF_PALETTE, "user:" + name);
      search.value = "";
      await render();
      grid.querySelector('[aria-checked="true"]')?.scrollIntoView({ block: "nearest" });
      say(`Added “${palette.name}”.`);
    }

    async function addText(text, name) {
      try {
        await save(normalisePalette(JSON.parse(text), name), name);
      } catch (e) {
        console.warn("[M3E] palette import:", e);
        say("That isn't a palette: expected JSON with at least a “primary” colour like \"#6750a4\".", true);
      }
    }

    function importFile() {
      const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
      fp.init(window.browsingContext, "Import palette", Ci.nsIFilePicker.modeOpen);
      fp.appendFilter("JSON", "*.json");
      fp.open(async (result) => {
        if (result !== Ci.nsIFilePicker.returnOK) return;
        try {
          await addText(await IOUtils.readUTF8(fp.file.path), fp.file.leafName.replace(/\.json$/i, ""));
        } catch (e) {
          say("The file could not be read.", true);
        }
      });
    }

    async function paste() {
      try {
        await addText(await navigator.clipboard.readText(), "Pasted palette");
      } catch {
        say("The clipboard could not be read.", true);
      }
    }

    function fromColour() {
      const hex = colour.value;
      save({ name: hex, light: paletteFromSeed(hex, false), dark: paletteFromSeed(hex, true) }, hex)
        .catch(() => say("The palette could not be saved.", true));
    }

    async function remove(id, name) {
      try {
        if (Services.prefs.getStringPref(PREF_PALETTE, "") === id) setPref(PREF_PALETTE, "");
        await IOUtils.remove(PathUtils.join(userPaletteDir(), id.slice(5) + ".json"));
        await render();
        say(`Removed “${name}”.`);
        search.focus();
      } catch {
        say("The palette could not be removed.", true);
      }
    }

    function card(id, entry) {
      const button = el("button", {
        type: "button", role: "radio", class: "m3e-d-card", "data-id": id, title: entry.name,
        onclick: () => { setPref(PREF_PALETTE, id); say(""); },
      },
      el("span", { class: "m3e-d-swatch" }, el("i"), el("i"), el("i")),
      el("span", { class: "m3e-d-name" }, entry.name));
      if (!id.startsWith("user:")) return button;
      return el("div", { class: "m3e-d-own" }, button,
        el("button", { type: "button", class: "m3e-d-remove", "aria-label": `Remove ${entry.name}`, title: "Remove", onclick: () => remove(id, entry.name) }));
    }

    async function render() {
      const own = await userPalettes();
      entries = { "": { name: "Automatic" }, ...own, ...(await presets()) };
      grid.replaceChildren(...["", ...Object.keys(own), ...Object.keys(await presets())].map((id) => card(id, entries[id])));
      filter();
      update();
    }

    function filter() {
      const q = search.value.trim().toLowerCase();
      let shown = 0;
      for (const node of grid.children) {
        const button = node.matches(".m3e-d-card") ? node : node.querySelector(".m3e-d-card");
        node.hidden = !entries[button.dataset.id].name.toLowerCase().includes(q);
        shown += !node.hidden;
      }
      say(shown ? "" : "No palette with that name.");
    }

    // Reflects the prefs, wherever they were changed.
    function update() {
      const id = Services.prefs.getStringPref(PREF_PALETTE, "");
      const scheme = Services.prefs.getStringPref(PREF_SCHEME, "shell");
      const shownScheme = getComputedStyle(document.documentElement).getPropertyValue("--m3e-scheme").trim();
      const current = entries[id];
      const single = current && !current.light !== !current.dark;
      for (const b of grid.querySelectorAll(".m3e-d-card")) {
        const entry = entries[b.dataset.id];
        const on = b.dataset.id === id;
        b.setAttribute("aria-checked", on);
        const p = entry[shownScheme] ?? entry.dark ?? entry.light;
        const swatch = b.querySelector(".m3e-d-swatch");
        if (!p) continue;
        swatch.style.setProperty("--s", p.surface_container);
        ["primary", "secondary", "tertiary"].forEach((role, i) => swatch.children[i].style.setProperty("--c", p[role]));
      }
      const checked = grid.querySelector('[aria-checked="true"]');
      for (const b of grid.querySelectorAll(".m3e-d-card")) b.tabIndex = b === (checked ?? grid.querySelector(".m3e-d-card")) ? 0 : -1;
      for (const b of schemes) {
        b.disabled = !!single;
        b.setAttribute("aria-pressed", single ? b.dataset.scheme === (current.dark ? "dark" : "light")
          : b.dataset.scheme === scheme || (b.dataset.scheme === autoScheme && !["light", "dark"].includes(scheme)));
      }
      const radius = Services.prefs.getStringPref(PREF_RADIUS, "1");
      const step = RADIUS_STEPS.reduce((best, s, i) => Math.abs(s - radius) < Math.abs(RADIUS_STEPS[best] - radius) ? i : best, 0);
      slider.value = step;
      sliderValue.textContent = RADIUS_NAMES[step];
      slider.setAttribute("aria-valuetext", RADIUS_NAMES[step]);
    }

    slider.addEventListener("input", () => setPref(PREF_RADIUS, RADIUS_STEPS[slider.value]));
    grid.addEventListener("keydown", (e) => {
      const cards = [...grid.querySelectorAll(".m3e-d-card")].filter((b) => !b.closest("[hidden]"));
      const at = cards.indexOf(e.target);
      if (at < 0) return;
      const top = cards[at].getBoundingClientRect().top;
      const row = cards.filter((b) => Math.abs(b.getBoundingClientRect().top - cards[0].getBoundingClientRect().top) < 4).length;
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: row, ArrowUp: -row }[e.key];
      const to = e.key === "Home" ? 0 : e.key === "End" ? cards.length - 1 : step ? at + step : -1;
      if (!step && to < 0) return;
      e.preventDefault();
      cards[to]?.focus();
    });

    const root = el("dialog", { id: "m3e-designer", "aria-labelledby": "m3e-d-title" },
      el("header", {},
        el("h1", { id: "m3e-d-title" }, "Palettes and corners"),
        el("button", { type: "button", class: "m3e-d-close", "aria-label": "Close", title: "Close", onclick: () => root.close() })),
      el("div", { class: "m3e-d-controls" },
        el("div", { class: "m3e-d-schemes", role: "group", "aria-label": "Light or dark" }, ...schemes),
        el("label", { class: "m3e-d-radius" }, el("span", {}, "Corners"), slider, sliderValue)),
      el("div", { class: "m3e-d-tools" },
        search,
        el("span", { class: "m3e-d-seed" }, colour, el("button", { type: "button", onclick: fromColour }, "Create from colour")),
        el("button", { type: "button", onclick: importFile }, "Import JSON"),
        el("button", { type: "button", onclick: paste }, "Paste JSON")),
      note,
      grid);
    root.addEventListener("mousedown", (e) => {
      if (e.target !== root) return;
      const r = root.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) root.close();
    });
    document.body.append(root);
    return { root, render, update, search };
  }

  async function openDesigner() {
    try {
      designer ??= buildDesigner();
      if (designer.root.open) return;
      await designer.render();
      designer.root.showModal();
      const checked = designer.root.querySelector('[aria-checked="true"]');
      checked?.scrollIntoView({ block: "nearest" });
      checked?.focus();
    } catch (e) {
      console.error("[M3E] could not open the picker:", e);
    }
  }

  function setupDesigner() {
    applyRadius();
    const changed = () => refresh().then(syncPages).then(() => designer?.root.open && designer.update());
    const observers = {
      [PREF_PALETTE]: changed,
      [PREF_SCHEME]: changed,
      [PREF_RADIUS]: () => { applyRadius(); if (designer?.root.open) designer.update(); },
      // Sine has no button preference: either direction of its checkbox opens the picker.
      [PREF_DESIGNER]: () => {
        if (Services.wm.getMostRecentWindow("navigator:browser") === window) openDesigner();
      },
    };
    const observer = { observe: (_s, _t, name) => observers[name]?.() };
    for (const name of Object.keys(observers)) Services.prefs.addObserver(name, observer);
    window.addEventListener("unload", () => {
      for (const name of Object.keys(observers)) Services.prefs.removeObserver(name, observer);
    }, { once: true });

    const anchor = PanelMultiView.getViewNode(document, "appMenu-settings-button");
    if (anchor) {
      const item = document.createXULElement("toolbarbutton");
      item.id = "appMenu-m3e-designer-button";
      item.className = "subviewbutton";
      item.setAttribute("label", "Palettes and corners");
      item.addEventListener("command", () => {
        PanelUI.hide();
        openDesigner();
      });
      anchor.before(item);
    }
  }

  function unloadSheet() {
    if (!sheetURI) return;
    try {
      utils.removeSheetUsingURIString(sheetURI, sheetType);
    } catch {}
    sheetURI = null;
  }

  function loadPalette(css, type) {
    const next = "data:text/css;charset=utf-8," + encodeURIComponent(css);
    if (next === sheetURI && type === sheetType) return;
    utils.loadSheetUsingURIString(next, type);
    unloadSheet();
    sheetURI = next;
    sheetType = type;
  }

  async function refresh() {
    try {
      const id = Services.prefs.getStringPref(PREF_PALETTE, "");
      if (id) {
        const key = "palette:" + id;
        if (lastSource === key) return;
        const palette = await paletteById(id).catch(() => null);
        if (Services.prefs.getStringPref(PREF_PALETTE, "") !== id) return;
        if (palette) {
          loadPalette(cssFromPalette(palette), utils.USER_SHEET);
          lastSource = key;
          lastMtime = -2;
          return;
        }
        // A palette that no longer exists: fall through to the automatic one.
      } else if (lastSource?.startsWith("palette:")) {
        unloadSheet();
        lastSource = null;
        lastMtime = -2;
      }
      const src = await pickSource();
      if (Services.prefs.getStringPref(PREF_PALETTE, "") !== id) return;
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

      loadPalette(css, utils.AUTHOR_SHEET);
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
    "--m3e-scheme", "--m3e-page", "--m3e-page-card", "--m3e-page-field", "--m3e-page-header", "--m3e-rs",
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

  // Media cards. A card shows its controller's title and the tab's icon, not the tab
  // itself, so it is matched against the tabs' media controllers: by title, then by the
  // icon on its button, then, if there is one of each, by elimination (sites may send
  // the title and artwork at different times). Re-evaluated in one rAF whenever the bar's
  // markup or labels change, or a controller announces new metadata.
  let mediaFrame = 0;
  const watchedControllers = new WeakSet();

  function artworkSource(artwork, base) {
    const size = (a) => {
      const text = String(a.sizes || "").toLowerCase();
      if (text === "any") return 1024;
      return Math.max(...text.split(/[x\s]+/).map(Number).filter(Number.isFinite), 0);
    };
    for (const a of [...(artwork ?? [])].sort((x, y) => size(y) - size(x))) {
      try {
        const url = new URL(a.src, base).href;
        if (/^(https?|data|blob|moz-extension):/i.test(url)) return url;
      } catch {}
    }
    return "";
  }

  function mediaSources() {
    const out = [];
    for (const tab of gBrowser.tabs) {
      try {
        const browser = tab.linkedBrowser;
        const controller = browser?.browsingContext?.mediaController;
        if (!controller?.isActive) continue;
        if (!watchedControllers.has(controller)) {
          watchedControllers.add(controller);
          controller.addEventListener("metadatachange", queueMedia);
        }
        const meta = controller.getMetadata();
        out.push({
          title: (meta.title || "").trim(),
          icon: browser.mIconURL || "",
          src: artworkSource(meta.artwork, browser.currentURI?.spec),
        });
      } catch {}
    }
    return out;
  }

  function updateMedia() {
    mediaFrame = 0;
    const cards = [...document.querySelectorAll("#zen-media-controls-toolbar .zen-media-card:not([media-sharing])")];
    if (!cards.length) return;
    const sources = mediaSources();
    for (const card of cards) {
      const label = card.querySelector(".zen-media-title");
      const title = (label?.getAttribute("value") || label?.textContent || "").trim();
      const icon = card.querySelector(".zen-media-focus-button")?.style.listStyleImage ?? "";
      const byIcon = sources.filter((s) => s.icon && icon.includes(s.icon));
      const match = sources.find((s) => title && s.title === title) ??
        (byIcon.length === 1 ? byIcon[0] : null) ??
        (cards.length === 1 && sources.length === 1 ? sources[0] : null);
      const value = match?.src ? cssURL(match.src) : "";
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
    try { setupDesigner(); } catch (e) { console.warn("[M3E] picker unavailable", e); }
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
      queueMedia();   // cards that were there before the script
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
