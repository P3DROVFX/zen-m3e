# Design notes

How the ii shell's Material 3 Expressive guide maps onto Zen. Read the shell's
`docs/design/material3-expressive.md` first; this file only records the decisions.

## Tokens

`src/02-tokens.css` mirrors the shell's `Appearance`:

| Shell | Mod |
|---|---|
| `rounding.small/normal/large/verylarge/full` (12/17/23/32/full) | `--m3e-r-sm/md/lg/xl/full` |
| `expressiveFastSpatial` 350 ms | `--m3e-spatial-fast`, `--m3e-d-fast` |
| `expressiveDefaultSpatial` 500 ms | `--m3e-spatial`, `--m3e-d` |
| `expressiveEffects` 200 ms | `--m3e-effects`, `--m3e-d-effects` |
| `emphasizedDecel` 400 ms / `emphasizedAccel` 200 ms | `--m3e-decel`, `--m3e-accel` |
| `colLayer0/1/2`, sheet, field | `--m3e-window/layer1/layer2/sheet/field` |
| matugen roles | `--m3-<role>` (both schemes as `--m3-light-*` / `--m3-dark-*`) |

Nothing outside the tokens file hard-codes a colour, radius or duration.

Every corner is multiplied by `--m3e-rs` (`m3e.radius`, default 1). Use the `--m3e-r-*`
tokens, or `calc(Npx * var(--m3e-rs))` for a one-off; `--m3e-r-circle` instead of 50%.

## One technique, one place

The guide asks not to repeat a technique. Where each one lives:

| Technique | Where | Why there |
|---|---|---|
| Grouped list (joins + notch around the selection) | sidebar tabs, pinned rows and folders | groups the browser rail |
| Separate rows with a gap + icon badge | menus, app menu | the shell's own menu style |
| Section caption (caption face, no surface) | PINNED, TABS (the + is the new-tab button) | sections split by type and space, not panes |
| Expanding chip | the current space in the foot | names the space without a header block |
| Toolbar group (icon buttons; the current one a tonal pill that unfolds its label) | library destinations | the shell's toolbar; frees the rail's column for content |
| Edge fade on scroll | the tab list, library history | shell technique; replaces divider lines |
| Shape is state (circle ↔ rounded square) | essentials, icon buttons, create FAB | small, frequent state changes |
| Polygon morph (equal-vertex `clip-path`) | space mark in the foot chip (Cookie-9 → 12 on hover) | identifies the current space |
| Flat result rows | floating search | native ranking and keyboard order, with a heading when the source changes |
| Language pair (caption-over-value pills around a tertiary cookie swap) | translations panel | the shell's translator; the swap is the panel's one expressive shape |
| Dashed unselected chip | "New tab", secondary buttons, library filters | an action that is not a state |
| Wide display face (`wdth 140`) | space name, panel titles | headings only, never body text |
| Corner badge (24 px circle; primary while its page is open) | Glance tabs | a tab inside a tab, not a row |
| Pill selection | menu items, subview buttons | keyboard/hover target |
| Weight change on selection (animated `wght`) | tabs, menu rows | "animate weight, don't swap it" |
| Slide from the top | floating search sheet, first reveal only | never replayed while typing |

## Type

Google Sans Flex is loaded through `@font-face` (`fonts/GoogleSansFlex.ttf`): with the
fontconfig face Gecko ignores `font-variation-settings` in chrome. Roles in
`02-tokens.css` always list `wght, wdth, ROND` in that order so weights interpolate:
body 440, label 560, strong 760/104, title 780, display 840/140 (wide), caption 820/118
uppercase, condensed 600/74 for urls and shortcuts.

## Elevation

No shadows. Surfaces are separated by the tone ladder (window → layer → sheet →
field) and by gaps; popups by their own surface colour.

## Motion

- Corner morphs use `--m3e-morph` (a soft spring) between concrete radii. Animating to
  or from `999px` with the spatial springs dips through 0 — a square flash — so animated
  pills use half their height instead.

- Springs (`--m3e-spatial*`) only for shape and position; colour and opacity use the
  effects curve.
- The floating field (640 × 72 px) slides to a 64 px inset, reduced on short windows.
  The ii overview's smooth slide uses OutCubic over 420 ms and InCubic over 260 ms.
  The results expand separately so typing never restarts the sheet's entrance.
  Zen closes its popover synchronously. An inert copy handles the exit while focus
  and navigation return immediately to the browser.
- Menus spring from 0.92 towards their
  anchor side. On Linux the popup *window* can only fade, so the content animates inside it.
- Context menus (opened at the pointer) grow from 0.8 out of the click point, with a
  short 0.5 → 1 fade; the script computes the origin once the popup is laid out, so a
  menu flipped or slid at a screen edge still grows from the click.
- `::part()` doesn't apply from Sine's user sheet: anything inside a popup's or a
  menulist's shadow tree is reached from `m3e.uc.js` (or by inheritance from the host).
- No loops, no pulses, no decorative rotation. Hover 1.02 / press 0.95 is the only scale
  (press only here; hover scale would blur text in Gecko).
- `prefers-reduced-motion` and `m3e.reduced-motion` zero the spatial durations.

## Colour pipeline

```
wallpaper ─ matugen ─▶ sine-mods/m3-expressive/colors.css  (both schemes + {{ mode }})
                         │
chrome.css ── @import ───┘   unlayered: wins over the fallback palette (@layer)
           └─ -moz-pref("m3e.scheme", …) blocks (!important) force light/dark/system
m3e.uc.js  ── reloads colors.css as an author sheet when it changes (optional)
           └─ copies the window's computed tokens + content.css into one user sheet for
              about: pages (global, so it reaches content processes)
```

## Browser pages

`src/content/pages.css` maps Firefox's design tokens onto the scheme for `about:` pages. It
is registered by the script and not listed as Sine's `content` style: Sine adds that style to
every website, where a page could read the palette's variables. For the same reason
`about:blank` and `about:srcdoc` (frames inside websites) are left out. Websites only get a
`::selection` background, as a tint, so the text keeps its own colour.

On glass the canvas (`--m3e-page`) is transparent and cards are tinted. What floats is opaque,
and sticky headers turn solid once the page scrolls (a scroll-driven animation).

## Sidebar order

```
top bar · library        ← moved up from the foot (absolute, no layout change saved)
URL field
essentials tiles
[ + New Tab ]            dashed chip, outside the scroller (always visible)
PINNED                   caption only when there are pins
  pins / folders         closed folder = 1 row: icon · name · favicons · count
TABS                     caption
  tab list
foot: (◆ Space) ◇ ◇   [+] current space expands with its name; FAB
```

SuperPins' icon grid for pinned tabs is overridden inside the pinned section (doubled-id
selectors); essentials keep their tiles.

## Little Zen

Little Zen (`:root[zen-little-window]`) is the same `browser.xhtml`, so tokens, type and
the docked URL field apply unchanged. Its own chrome is themed in `18-little-window.css`
and the tokens file: the "open in space" control is a toolbar-group pill (tonal, unfolds
its label, the space name in the strong face, the shortcut condensed), the container chip
a field pill, the intro a primary-container card (not white-on-primary), and download
cards sheets with no glow. Zen's raw `--zen-little-window-*` tokens are mapped onto the
scheme in `02-tokens.css`, so nothing here hard-codes a colour.
