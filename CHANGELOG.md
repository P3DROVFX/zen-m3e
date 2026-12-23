# Changelog

## Unreleased

- **Compact sidebar:** the floating sidebar blurs the page under it, with or without glass, also over pages made transparent by Zen Internet. *Compact sidebar tint* (`m3e.compact-tint`) goes from 30% to 90%, and *Solid compact sidebar* (`m3e.compact-solid`) brings the old look back. It also stays solid when the system asks for reduced transparency.
- **Menu tint:** `m3e.menu-tint` replaces the *Translucent menus too* checkbox: nearly solid (the default), 85%, 75% or 65%. Rows are lighter too, so more of the blur shows. If you had the checkbox on, choose a tint.

## 1.3.2 — 2026-12-22

### New

- **Palettes:** a picker with 51 ready-made palettes (Catppuccin, Gruvbox, Nord, Dracula, Tokyo Night…), light/dark and corners. Open it from the app menu (*Palettes and corners*) or the mod's settings. Add your own from a colour, a JSON file or the clipboard; they live in `chrome/m3e-palettes` in the profile and survive updates. *Automatic* keeps following matugen or the shell. Needs the script.
- **Corner radius of every component:** `m3e.radius` scales every corner from square to 150%, in the browser and its `about:` pages. The default looks as before. The page's own radius setting is multiplied by it.
- **Floating search on open pages (#3):** a new *Floating search* setting exposes Zen's `zen.urlbar.behavior`. Choose *Always* to float the search when clicking the address bar with a page open. The default is unchanged.
- **Browser pages follow the palette (#3):** Settings, Add-ons, `about:config`, `about:support` and most other `about:` pages use the mod's colours and light/dark mode, with live updates. Dialogs in Settings match too.
- **Glass on browser pages (#3):** with glass and transparent pages both on, `about:` pages show the glass behind tinted cards. Menus, dialogs and headers with content scrolling under them stay opaque.
- **Selected text (#3):** solid primary in the browser and its pages, and a primary tint on websites. A site's own selection colour wins, and websites can't read the palette's variables.
- These page styles live in the new `content.css` and need the mod's script (`sine.allow-unsafe-js`). Copy installs need to run the installer again.
- **Status panel (#3):** the link address and loading text at the page's corner are a small floating pill in the palette. It rises in, fades out and still moves away from the pointer. It is opaque, because Zen can't blur the page under it.

### Fixes

- **Spaces:** with many spaces in a narrow sidebar, the others shrink to dots that open into their icon on hover, and the current one keeps its mark. The strip no longer accepts a native background.
- **Menu checkboxes and radios (#3):** checked items show their mark again. Current Firefox writes the checked state differently, so every item looked unchecked.
- **Disabled menu items (#3):** Back, Forward and the other round buttons lose their background and dim their icon when they can't be used. Icons of disabled rows dim with their label.
- **Glance badge (#3):** the favicon is centred in a round badge that stays inside the tab's row, for regular, pinned and folder tabs. On essentials it sits on the tile's corner.
- **Album art:** cards also match by site icon and update when a site sends its artwork late. On Windows, art was usually missing because Sine doesn't run local mods' scripts by default: `install.ps1` now says so, and `-EnableScript` turns them on.

## 1.3.1 — 2026-12-18

### Fixes

- **Collapsed folders with active tabs (#2):** collapsing a folder or nested subfolder while it holds an active tab no longer leaves empty gaps above the active tab or hides rows at full height.
  - Stopped overriding Zen's inline `height: 0` on pinned rows inside collapsed folders (`src/04-sidebar.css`), zeroed padding/margin on hidden rows and nested subfolder headers, clipped overflow, and zeroed nested folder bottom margins while an ancestor folder is collapsed.
  - Respected `[hidden]` on `.tab-group-container` so empty collapsed subfolders stay hidden (`display: none`).
  - Changed the folder deal-in animation (`m3e-drop-in`) from `both` to `backwards` and excluded open subfolders inside collapsed parent folders (`src/12-motion.css`), so inactive rows no longer stay pinned at `opacity: 1`.

## 1.3.0 — 2026-12-12

### Floating search

- Search slides down from the top as a single rounded field. Typing expands the panel below it. Clearing the query collapses it, and closing reverses the slide. Both transitions respect reduced motion.
- Results keep Zen's order and keyboard navigation. Localised headings distinguish suggestions, history, bookmarks and open tabs. Two-line links, relative history dates, site favicons (including autofill), an Enter hint and tab actions make results easier to scan.
- The clear button, scroll fades and three-dot menu have been redesigned. The menu now pairs actions with icons. The oversized first result and dark backing around the panel are gone.
- Only the active Zen window blurs while search is open. Enable `m3e.search-dim-background` to dim it instead. The backdrop fades out smoothly even if you close search immediately.
- Enable `m3e.search-show-suggestions` to see suggestions as soon as search opens. Both switches are in the mod's Sine settings.

### Sidebar and find in page

- Compact mode now opens a floating sidebar with rounded corners, an inset from the window edge and tighter horizontal spacing.
- Space icons and their chips share the primary palette. Folder icons sit closer to their labels, nested tabs use less indentation and the pinned tab reset action sits at the trailing edge.
- **Ctrl+F** opens a top-right popup with a match count, visible focus and options that wrap on narrow windows.

### Windows support

- The new PowerShell installer discovers Zen profiles, accepts an explicit `-ProfilePath`, registers the mod with Sine and supports backups, updates and removal. Updates preserve the local font, colour scheme and enabled state. No administrator privileges or Quickshell required.
- The Windows ZIP includes a checksum-verified copy of Google Sans Flex and its OFL licence. Optional matugen palettes can be generated from a seed colour or an image.
- On Windows 11, glass uses Zen's native backdrop settings for Mica, Mica Alt or Acrylic, with a solid fallback. The Windows script skips Linux shell polling.
- Added Windows installation, update and compatibility guides and an offline installer test. Native Windows 11 backdrop rendering still needs visual verification.

### New identity

- The new Zen M3E asterisk and dot appear on an orange squircle in the README and release banner. The logo set includes transparent, circular, squircle and monochrome variants in SVG and PNG.

## 1.2.3 — 2026-12-03

- Little Zen themed. The small quick-lookup window is the same browser.xhtml with
  `:root[zen-little-window]`, so the shell's palette, type and docked URL field already
  reach it; `18-little-window.css` adds the window's own chrome — the "open in space"
  pill and its shortcut, the container chip, the intro card and the download cards — on
  the scheme, and `02-tokens.css` maps Zen's raw `--zen-little-window-*` tokens onto the
  shell.
- Updated for Zen 1.25b (Firefox 161). Checked against 1.24.3b: the sidebar, menus and
  URL bar markup and the base menupopup are unchanged (1.25b only refactors tokens and
  adds context-menu items), so no selector changes were needed there. The new tab-group
  and close-tabs items get the shell's folder / close icon badges.
- Live palette reload (`m3e.uc.js`) now also follows Quickshell's
  `~/.local/state/quickshell/user/generated/colors.json` whenever it is newer than
  `colors.css`, so built-in JSON themes (`defaults/themes/*.json`), user-saved themes,
  intense surface boosts and colour overrides apply in real time instead of staying stuck
  on the last wallpaper-generated matugen palette. `m3e.colors-path` also accepts `.json`
  files directly.

## 1.2.2 — 2026-11-22

- Translations panel redesigned. The two languages are tonal pills side by side — a
  "Translate from ⌄" caption over the language, like Android's translator — with a
  cookie-shaped tertiary swap button between them that exchanges the languages through
  the panel's own lists (the arrows turn half a turn per swap). Cancel and Translate
  share the footer's width: Cancel dashed, Translate primary. The header uses the wide
  display face and the settings gear is a round icon button; errors sit on an
  error-container card. When re-translating, the "to" pill takes the whole row.
- Panel footers: a main action marked `[default]` (translations, not only `.primary`)
  was drawn as a dashed secondary with on-primary text — dark text on a transparent
  button. It is filled primary now, with M3 disabled colours; secondaries keep
  on-surface text and get hover/press tints.

- Context menus (tab, page, toolbar…) scale up from the point you clicked, with only a
  short, shallow fade; near a screen edge, where the menu flips or slides, the origin
  follows the click to the menu's other corner or side. Their rows no longer deal in
  separately.
- Found along the way: Sine loads the mod as a user sheet, where Gecko ignores
  `::part()`, so no rule on a popup's `::part(content)` has ever applied (the anchored
  menus' spring in `06-menus.css` included). The context-menu motion is therefore
  driven by the script (Web Animations on the content box), and the script also hides
  the translations menulists' own chevrons.

## 1.2.1 — 2026-11-20

- Extensions pinned to a toolbar lost the panel's row style: the menu-row rule for the
  extensions panel also matched the pinned button, giving it a surface, a 42 px height
  and a 30 px icon badge that pushed it out of line. It now applies only inside the
  panel; on the toolbar the button has no surface and centres its icon like the other
  buttons.

- Audio badge on the collapsed sidebar (and essentials): the favicon size rule made it
  20 px, and its upstream background had poor contrast. It is a 16 px circle on the
  favicon's corner again — primary while playing, the inverse surface when muted or
  blocked — and presses to 0.95.

## 1.2.0 — 2026-11-20

- Library redesigned around a top toolbar. The destinations (Routing, Media, Downloads,
  Boosts, Spaces, History) leave the side rail for one pill-shaped group at the top, in
  the shell's toolbar style: icon buttons at rest, the current one a tonal pill that
  unfolds its label. The 110 px the rail took goes to the content — search, filters and
  lists now use the library's full width — and Spaces cards start right under the
  toolbar. Back sits at the top start, beside the toolbar (top end with the sidebar
  on the right); customize and donate stay in a slim footer.
- The library has no surface of its own any more: the list and the rail painted solid
  layers over the window, so with glass on the open library ignored the transparency.
  It now shows the window's background, the same tone (and glass) as the sidebar it
  covers.

- Library button in the *sidebar and top toolbar* layout: it fell to the foot and sat
  over the other buttons whenever Zen took the top bar's separator (its anchor) out of
  the DOM. It now anchors to the bar's last button — the compact-mode toggle, or
  whatever was added after it — and moves along when buttons are added or removed; the
  separator stays the anchor only in single-toolbar mode, where its 34 px slot is now
  confined. In compact mode with a top toolbar (Zen moves the bar out of the sidebar)
  or with an empty bar, the library returns to the foot instead of floating over the
  list, and Zen's recent-downloads stack works there again.

## 1.1.1 — 2026-11-18

- App menu: the account row is the primary-container hero again. The menu-row rule
  outranked it and kept the row's surface under on-primary-container text, so palettes
  whose on-primary-container is black showed the account name and email in black on a
  dark row. The row now has its own hover/press tones and a 16 px inset.

- Library button anchored to the top bar's separator (CSS anchor positioning) instead of
  a fixed 66 px offset: it sits right after the sidebar toggle in every layout — sidebar
  plus top toolbar, single toolbar, window controls on the left — and is centred on the
  bar. Falls back to the old offset where anchor positioning isn't supported.

- Hovering the library no longer hides the media card. Zen opens its recent-downloads
  stack above the sidebar foot on hover and masks the bottom of the tab list for it; with
  the button in the top bar that stack is off while the sidebar is expanded (the
  collapsed sidebar, where the button is back in the foot, keeps it).

## 1.1.0 — 2026-11-15

- Menus: hovering a row no longer widens the menu. The label is measured at its resting
  weight and the heavier active weight ellipsizes inside it (count badges such as
  "0 / 12" keep one weight). This also stops the flicker and vanishing menu on Wayland
  over the widest rows (e.g. *Open in New Container Tab*, *Select All Tabs*), which came
  from the popup window being resized on every hover.

- Ctrl+Tab switcher themed: a large sheet that scales up from its centre, tabs as cards
  (thumbnail, favicon in a circular badge, title) dealing in; the tab being switched to
  fills with primary and its thumbnail becomes concentric with the card; "Show all tabs"
  is a tonal pill.

- Installer: profile detection rewritten. It now finds the Flatpak's current profile
  folder (`~/.var/app/app.zen_browser.zen/zen`), `~/.config/zen` and the Snap, reads
  every install in `profiles.ini` (not only the first line of `installs.ini`), skips
  profiles without Sine, prefers the most recently used one and asks when several have
  Sine. Creates `chrome/sine-mods` when Sine hasn't made it yet.

- Page corner radius setting (`m3e.page-radius`: 0 / 4 / 8 / 12 / 17 / 23 / 32 px) for window
  managers with smaller window corners, where the page's corner looked larger than the
  window's. Falls back to the ii Dynamic Page Radius mod, then 23 px.

## 1.0.1 — 2026-10-30

- The installer installs Google Sans Flex when it's missing: official file from
  google/fonts (SIL OFL 1.1), pinned to a commit and SHA-256-checked, into
  `~/.local/share/fonts` with its `OFL.txt`. `--no-font-download` opts out. Detection
  now finds any variable Google Sans Flex, whatever its file name.
- First palette without `--source` on any desktop: after ii's colour, the installer
  detects the current wallpaper (swww/awww, hyprpaper, waypaper, KDE Plasma, GNOME) and
  says which source it used; `--help` and the end-of-install summary show how to pick
  a specific image with `--source`.
- `tools/banner.py` sets font axes by name (google/fonts' build has no GRAD axis).

## 1.0.0 — 2026-10-30

First stable release.
- README rewritten for release: hero banner (`tools/banner.py`, rendered from the
  showcase screenshot in the user's matugen colours), requirements, one installer for
  ii and non-ii systems, glass / Transparent Zen integration, preferences, limitations,
  documentation map, contributing guide and credits.
- Old sandbox screenshots replaced by the showcase.
- MIT license.

## 0.9.3 — 2026-10-30

- `docs/compatibility.md`: what works for any Linux user, what is tied to ii / Hyprland,
  glass by compositor, requirements, behaviour without the script.
- Installer for non-ii systems: `--source IMAGE|#hex` for the first palette; creates the
  matugen config if missing; finds Flatpak Zen profiles; `--copy` also copies the matugen
  template. Fixed a silent exit (pipefail on `grep | head`) when several font files match.

## 0.9.2 — 2026-10-30

- Contracted media card redone: it is the full card, shorter (60 px) — album art and
  scrim, title, artist and play/pause stay; the top and bottom control rows fold away.
  Opening/closing on hover is one continuous motion (controls' max-height, fade, play
  button size and padding ease together; measured frame by frame on Hyprland: 60 → 152
  → 60 px with no jumps) instead of swapping layouts.

## 0.9.1 — 2026-10-30

- Media card: no light rim in the corners with album art (the card's own fill no longer
  sits under the art layer).
- Contracted by default: art thumbnail · title · play/pause (rounded square = playing,
  circle = paused), 52 px tall; the full card on hover. `m3e.media-expanded` keeps it
  full. Zen's looping title marquee is off.

## 0.9.0 — 2026-10-30

- Media player redesigned after Android's / the shell's media card: album art (Media
  Session artwork, read by m3e.uc.js) under a surface scrim — secondary container
  without art —, the tab's favicon as the app chip, mute / PiP / close top-right, title
  in the title face and artist, a 56 px play/pause that is a rounded square while
  playing and a circle when paused, prev · progress · next below; while playing the
  elapsed progress is a static M3E wave. Always expanded (no hover reveal); Zen's card
  stacking still works. Collapsed sidebar: just the play/pause control.

## 0.8.1 — 2026-10-30

- New-tab chip: the label sat ~3.5 px above the "+" (its 28 px box left spare height
  under one 25 px line). One 16 px line box plus a 1 px optical nudge; measured on the
  rendered pixels, cap centre and "+" centre now within half a pixel.

## 0.8.0 — 2026-10-30

- Collapsed sidebar: every icon exactly centred (measured on all rows — the expanded
  paddings, the folder indent and the pinned-label override no longer apply); folders
  show just their icon (no name, count or preview overflowing); PINNED/TABS captions
  become a gap; the current space is a plain circle; the library returns to the foot;
  the new-tab chip is a dashed circle.
- No shadows: menus, panels, the search overlay, dialogs, toasts, the find bar, the
  update card and the compact sidebar are told apart by tone, not elevation.

## 0.7.1 — 2026-10-30

- Zen Internet works with the glass: when `browser.tabs.allow_transparent_browser` is on,
  nothing opaque is painted behind pages, so sites it makes transparent show the
  Hyprland blur (before, they showed the scheme's surface colour instead).
- `install.sh --glass` turns `allow_transparent_browser` on (it is what Zen Internet
  needs); sites with their own background — and video — stay opaque.

## 0.7.0 — 2026-10-29

Glass, tested on Hyprland: the browser UI is translucent (compositor blur shows through
sidebar, top bar, gaps and empty tabs) while pages and video stay opaque, as Zen's Mica
does on Windows.
- One translucent window layer (`#zen-browser-background`), every other window-level
  layer transparent; tint presets light / medium / strong.
- Empty tabs show the glass (their about:blank isn't drawn while current).
- Floating surfaces over the page stay nearly opaque (backdrop-filter can't sample web
  content); menus nearly opaque unless popup blur is on.
- `install.sh --glass`: window alpha on, transparent pages off, and the old
  userChrome/userContent transparency rules moved out with backups.
- Glass preferences in the mod's settings (including the Zen prefs it relies on).

## 0.6.0 — 2026-10-29

- Search overlay scales up (0.86 → 1) with the emphasized-decelerate ease.
- Site panel redesigned: tonal quick-action pills, circle → rounded-square extensions,
  dashed "add", caption headers with tonal Manage/More chips, menu-style settings row,
  tonal security pill and round footer buttons.
- Micro-motion: selection pop (tabs, results, space chip), space mark pop-in, folder rows
  deal in on open, preview/count pop, close button pop on hover, FAB plus turns into a
  cross while its menu is open, menu rows stagger in, check marks pop, snackbars rise,
  library sections lift in, press feedback on small controls.

## 0.5.1 — 2026-10-29

- Folder rows share the header's column without SuperPins: Zen's 14 px per-tab indent in
  folders is cancelled (only the row content is indented).

## 0.5.0 — 2026-10-29

- Essentials no longer overflow the sidebar: the in-flow grid shares the URL field's box.
- SuperPins integrated (MIT, credited): essentials width / gap / auto-grow (the last row
  stretches too), transparent essentials, favicon size (default 20 px), dimmed unloaded
  tabs, hidden sidebar scrollbar — all as `m3e.*` preferences. SuperPins can be disabled.
- The sidebar scrollbar is hidden from the script (it lives in a shadow tree whose sheet
  marks it `!important`).

## 0.4.2 — 2026-10-29

- The new-tab chip no longer slides under the essentials: the current essentials grid is
  back in the flow and the space's inline padding-top is dropped.
- Menus: M3 checkbox (outlined → primary fill with a check) and radio (outlined →
  primary ring with a dot) in the badge column.

## 0.4.1 — 2026-10-29

- New tab is the dashed chip again, at the top of the list and outside the scroller (so
  it never scrolls away); TABS and PINNED stay as captions.
- Pinned rows, folders, the tab list, the URL field and the new-tab chip share one box
  (the spaces wrapper is clipped instead of scrollable, and each space is no wider than
  the list); pinned rows are as tall and as tightly spaced as tab rows; folders sit 8 px
  apart.
- The first and last tab get the group's outer radius again (Zen's hidden empty tab no
  longer counts).
- Closed-folder favicon preview: each icon on its own round chip with a ring.
- Spaces with an icon (not an emoji) keep a 14 px icon inside the 26 px cookie.
- The spaces strip never widens the sidebar.

## 0.4.0 — 2026-10-29

Sidebar reorganised so the tab list starts near the top:
- Space header removed; the current space's chip in the foot expands with its name and
  carries the space mark in a morphing cookie.
- Pinned tabs and folders are rows under a PINNED caption (SuperPins' grid overridden in
  the pinned section). A closed folder is one row with a three-favicon preview and a tab
  count (m3e.uc.js); an open folder lists its tabs indented, as its own group.
- The new-tab button becomes the TABS caption with a `+` at its end.
- The library button moves up to the top bar.
- Pinned section matches the tab list's box; no 25 px hole before TABS.

## 0.3.0 — 2026-10-29

- Zen Library themed: navigation rail (pill → rounded square in primary container),
  field-pill search, tonal filter button, dashed filter chips, caption group headings,
  favicon tiles, condensed subtitles, scroll fade instead of a border, space panes.
- Spaces switcher icons centred (panel row rules no longer leak onto `.subviewbutton`s
  outside panels).
- "New" menu rows centred (a two-value padding variable had become `padding-bottom`).
- Folders span the same width as the space header, with 8 px between them.
- "New tab" chip content centred.
- App menu rows keep an 8 px margin from the panel edge; zoom row rebuilt (connected
  − 100% + group, separate full-screen button).
- Search: the field ends flush with the results; the results scroller has a radius, so
  rows are clipped round instead of cut square.

## 0.2.0 — 2026-10-29

- Type: Google Sans Flex through `@font-face` so the variable axes actually apply; type
  roles (display, title, strong, caption, condensed); selected tabs/results/menu rows gain
  weight with an animated `wght`.
- Corners no longer flash square on hover: concrete pill radii and a soft morph curve.
- Sidebar: space header and folders as panes; collapse chevron and "Clear" button gone;
  tighter tab rows (2 px gap); pinned tile icons centred; the tab list fades at its edges
  while scrolling instead of drawing divider lines; update card opaque.
- Search: compact hero (caption + title, no wrapping); results as a grouped list with the
  shell's dynamic radius; hero and rows share one text column.
- Menus and app menu in the shell's style: separate rows, icon badges (Zen icons mapped
  onto context-menu items), group gaps.

## 0.1.0 — 2026-10-29

First release.

- Tokens mirroring the ii shell's `Appearance` (shape scale, M3E spring curves, surface ladder).
- matugen template with both schemes; `colors.css` imported by `chrome.css`, so the theme
  works without scripts. Scheme follows the shell, the system, or is forced (`m3e.scheme`).
- Sidebar: grouped tab list with a primary pill and notched neighbours, shape-is-state
  essentials, wide display face for the space header with a morphing cookie icon, dashed
  "new tab" chip, create FAB, media card, folders.
- Search overlay: Clover-4 → Sunny badge, field pill, "top result" hero with caption,
  springing "Open ↵" pill and clipped ornament, wide group headings, favicon tiles, pill
  selection, engine chips, spring entrance and one-shot staggered rows.
- Menus and panels: item → pill morph, gap separators, tertiary open submenu, spring from
  the anchor, title-face headers, connected zoom group, dashed/filled buttons.
- Tooltips, find bar, toasts, notifications, glance, split view, scrollbars.
- `m3e.uc.js`: live palette reload and popup entrance flag.
- `install.sh` (symlink/copy, matugen hook, uninstall) and sandboxed visual tests.
