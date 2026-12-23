# <img src="assets/logo/zen-m3e-orange-squircle.svg" width="40" alt=""> zen-m3e

![zen-m3e, Material 3 Expressive for Zen: a full browser window with folders, spaces and playing media, and the list of what the mod covers](assets/hero-banner.jpg)

**[Latest release](https://github.com/P3DROVFX/zen-m3e/releases/latest)** · [Install](#install) · [Changelog](CHANGELOG.md)

**Material 3 Expressive for [Zen Browser](https://zen-browser.app)**, as a
[Sine](https://github.com/CosmoCreeper/Sine) mod. Colours come live from
**[matugen](https://github.com/InioX/matugen)** (light and dark), type is
**Google Sans Flex** with its variable axes, shapes morph instead of spinning, motion uses
the M3E spring curves. Optional **glass** uses compositor blur on Linux or Zen's native
Windows 11 backdrop. Pages and video stay opaque by default.

It is the browser half of the design language of
[ii-p3drovfx](https://github.com/P3DROVFX/ii-p3drovfx) (an illogical-impulse Quickshell
shell for Hyprland). Quickshell is optional on Linux and unused on Windows.

---

## What it themes

- **Sidebar, reorganised** so your tabs start high: URL field · essentials · dashed
  *New tab* chip · **PINNED** (pinned tabs and folders as rows — a closed folder is one row
  with a favicon preview and a count) · **TABS**. Every list is a grouped shape whose
  current row becomes a primary pill while its neighbours round towards it. The current
  space is a chip in the foot that expands with its name. Lists fade at their edges
  instead of drawing lines. Compact mode floats the sidebar inside the window edge and blurs the page under it. A collapsed
  (icons-only) variant keeps every icon centred.
- **Search overlay** — a single field slides down from the top. Typing expands the
  sheet with localised section headings, two-line links, relative history dates and
  native tab actions. Clear the query to collapse it or press Escape to slide it away.
- **Menus and the app menu** in the shell's style: separate rounded rows, icons in
  circular badges (Zen's icon set mapped onto context menus), M3 checkboxes and radios.
- **Ctrl+Tab switcher** — the tabs as cards on a large sheet: thumbnail, favicon badge and
  title; the tab you're switching to fills with primary and its thumbnail rounds in.
- **Site panel** (extensions popover), **Library**, **Little Zen** (quick-lookup window), **top-right find popup**,
  **status panel**, **toasts**, **tooltips**.
- **Translations panel** — the language pair as two pills ("From ⌄" over the language)
  around a cookie-shaped swap button; dashed *Cancel*, primary *Translate*.
- **Media player** like Android's: album art under a scrim, a big play/pause (rounded
  square ↔ circle), wavy progress; contracted by default, full on hover.
- **Browser pages** — Settings, Add-ons, `about:config` and most other `about:` pages use the
  palette, light/dark mode and glass; selected text follows the primary colour, on websites too.
- **Motion** — springs on shape and position, selection pops, folders dealing in,
  context menus growing out of the click;
  nothing loops; reduced motion honoured. **No shadows**: surfaces separate by tone.

## What's new

[![zen-m3e 1.3.2 — Material 3 Expressive for Zen Browser](assets/releases/zen-m3e-1.3.2.png)](https://github.com/P3DROVFX/zen-m3e/releases/tag/v1.3.2)

## Requirements

| | |
|---|---|
| **Zen Browser** with **Sine** | tested on Linux with Zen 1.25b, 1.26b and 1.27b |
| **matugen** ≥ 4 | optional — without it a built-in amber palette is used |
| **Google Sans Flex** (variable) | installed for you if missing (SIL OFL 1.1, from google/fonts) |
| `bash`, `python3`, `fontconfig`, `curl` | for `install.sh` (`curl` only to fetch the font) |
| Windows PowerShell 5.1 or PowerShell 7 | for `install.ps1` |
| Linux compositor with blur or Windows 11 with transparency | only for *glass* |

## Install

Install [Sine](https://github.com/CosmoCreeper/Sine), open Zen once, then close it.
Sine rewrites `mods.json` while Zen runs.

### Windows

Use **Windows PowerShell 5.1** or **PowerShell 7** as your regular user. The installer
runs without administrator rights, Bash, Python or Quickshell.

1. Download [zen-m3e-windows.zip](https://github.com/P3DROVFX/zen-m3e/releases/latest/download/zen-m3e-windows.zip) (includes Google Sans Flex)
   and extract the entire archive. A Git checkout works too.
2. With Zen closed, open the folder containing `install.ps1` in File Explorer.
   Type `powershell` in the address bar and press **Enter**.
3. Run the installation command. For PowerShell 7, replace `powershell.exe` with `pwsh`.

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1
   ```

   If Windows blocks the downloaded script, review it before running
   `Unblock-File .\install.ps1`, then retry the command.

4. Reopen Zen and go to **Settings → Sine → M3 Expressive**. Disable conflicting
   themes such as SuperPins, MatugenZen and Transparent Zen.

**Multiple profiles or portable Zen.** The installer reads `%APPDATA%\zen\profiles.ini`
and scans `%APPDATA%\zen\Profiles`. If it finds multiple Sine profiles or misses yours,
copy **Profile Folder** from `about:support`, close Zen and substitute that path below.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 -ProfilePath 'D:\Zen Profiles\Work'
```

**Optional features.** Append these arguments to the installation command as needed.

| Argument | Effect |
|---|---|
| `-NoFontDownload` | Install offline using the existing or bundled Google Sans Flex, or the system fallback. |
| `-Source '#6750a4'` | Generate a palette from a colour using matugen 4 on PATH. |
| `-Source 'C:\Pictures\wallpaper.jpg'` | Generate a palette from an image using matugen 4 on PATH. |

The built-in palette follows the system on a fresh Windows install. For live palette
reload, folder previews and media artwork, set `sine.allow-unsafe-js` to `true` in
`about:config` and restart Zen. This allows scripts from **all local Sine mods**,
so enable it only if you trust them.

#### Glass on Windows 11

1. Enable **Windows Settings → Personalization → Colors → Transparency effects**.
2. In **Zen Settings → Appearance → Window backdrop**, choose **Mica**, **Mica Alt**
   or **Acrylic** when available.
3. In **Settings → Sine → M3 Expressive**, enable **Show the Windows 11 backdrop**.
   Choose **Light** under **Glass tint** for more transparency.

#### Update or uninstall on Windows

The installer copies the mod into `<profile>\chrome\sine-mods\m3-expressive`.
To **update**, extract the latest ZIP into a fresh folder or run `git pull --ff-only`
in your checkout. Close Zen and rerun the installation command from the updated
folder. Omit `-Source` to keep your palette.

To **uninstall**, close Zen and run the following, adding `-ProfilePath` if needed.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 -Uninstall
```

Previous files and Sine registry backups stay in `<profile>\m3e-backups`.
See the [Windows guide](docs/windows.md) for backup recovery and backdrop limitations.

### Linux

```sh
git clone https://github.com/P3DROVFX/zen-m3e ~/Projects/zen-m3e
cd ~/Projects/zen-m3e
./install.sh
```

| Option | |
|---|---|
| `--source IMAGE` / `--source '#rrggbb'` | first palette from this image or colour instead of the detected one |
| `--copy` | copy instead of symlink (default symlink: `git pull` + restart updates it) |
| `--profile DIR` | a specific profile (*about:support → Profile Folder*). Without it the installer finds every Zen profile that has Sine — native, `~/.config/zen`, Flatpak, Snap — and asks if there is more than one |
| `--no-matugen` | don't touch matugen; use the built-in palette |
| `--no-font-download` | don't fetch Google Sans Flex if it isn't installed |
| `--glass` | glass window — see [Glass](#glass-transparent-zen) |
| `--uninstall` | remove the mod and its matugen block (backups are kept) |

What it does:

1. links (or copies) the mod into `<profile>/chrome/sine-mods/m3-expressive` and adds it
   to Sine's `mods.json`;
2. finds your variable Google Sans Flex — or, if there is none, downloads it from
   [google/fonts](https://github.com/google/fonts/tree/main/ofl/googlesansflex) (pinned
   commit, SHA-256 checked) into `~/.local/share/fonts` — and copies it into the mod:
   Gecko only applies variable-font axes in the browser UI to a face loaded through
   `@font-face`;
3. appends the template to `~/.config/matugen/config.toml` (created if missing), so every
   later `matugen` run also recolours Zen;
4. renders a first palette. matugen keeps no state of its own, so the installer finds a
   source: `--source`, else the ii shell's current colour, else the wallpaper your desktop
   shows (swww/awww, hyprpaper, waypaper, KDE Plasma, GNOME) — and says which it used.
   For a specific image or colour, run it with `--source`:

   ```sh
   ./install.sh --source ~/Pictures/wall.jpg     # or --source '#8c4a00'
   ```

Start Zen and open **Settings → Sine**: **M3 Expressive** is there with its preferences.
Disable **SuperPins**, **MatugenZen** and **Transparent Zen** if you have them — this mod
replaces all three.

To let the mod's script run (live palette reload, folder previews, album art), set
`sine.allow-unsafe-js` to `true` in `about:config`: Sine only runs scripts of locally
installed mods with it. Everything else works without it.

**On ii-p3drovfx** there is nothing to add: the installer takes the shell's current
colour, and from then on the shell's own matugen run recolours Zen on
every wallpaper change and light/dark switch. Keep **Light / dark** on *Follow the shell*.

**Everywhere else**, run matugen when your wallpaper changes (`matugen image ~/wall.jpg -m dark`,
or from your wallpaper tool); Zen follows within seconds (on restart without the script).
If your desktop switches light/dark without re-running matugen, set **Light / dark** to
*Follow the system*.

## Glass (Transparent Zen)

For Windows, see [Windows 11 backdrops](docs/windows.md#glass-on-windows-11).

On Linux, glass replaces [Transparent Zen](https://github.com/sameerasw/zen-themes/tree/main/TransparentZen):
the browser UI turns translucent and your compositor's blur shows through the sidebar,
top bar, gaps, empty tabs and the browser's own `about:` pages, while web pages and video
stay opaque. With Zen closed:

```sh
./install.sh --glass
```

It turns on `zen.widget.linux.transparency` (window alpha),
`browser.tabs.allow_transparent_browser` and `m3e.translucent`, and moves out old
`userChrome.css` / `userContent.css` rules that force *every* page transparent (backups
as `*.bak-zen-m3e`).

- **Sites** decide for themselves — in practice the **Zen Internet** add-on, whose per-site
  styles ([sameerasw/my-internet](https://github.com/sameerasw/my-internet)) clear a
  site's background so the glass shows through, as on Windows.
- **Tint** — *Glass tint* light / medium / strong in the mod's settings.
- **Menus** are separate popups and stay nearly opaque unless your compositor blurs
  popups (Hyprland: `decoration { blur { popups = true } }`); then lower
  *Menu tint*.

## Palettes and corners

App menu → **Palettes and corners** (or its checkbox in the mod's settings). It needs the
mod's script. Choose one of 51 palettes, light or dark, and the corners of every component.
*Automatic* goes back to matugen or the shell. Palettes with a single mode set light or
dark themselves.

Add your own with *Create from colour*, *Import JSON* or *Paste JSON*, or put files in
`<profile>/chrome/m3e-palettes`. Only `primary` is required; missing roles are generated:

```json
{ "name": "Mine", "primary": "#8bd5ca", "surface": "#1e2030", "on_surface": "#cad3f5" }
```

Use `{"name": "Mine", "light": {…}, "dark": {…}}` for both modes. Role names are matugen's
(snake_case); its `--json hex` output works as it is.

## Preferences

All in **Settings → Sine → M3 Expressive**.

| Preference | |
|---|---|
| `m3e.scheme` | light/dark: follow the shell (matugen's mode), the system, or force one |
| `m3e.palette` | set by the picker: a preset, your own, or empty for automatic |
| `m3e.radius` | corners of every component, 0 to 1.5 (default 1) |
| `m3e.colors-path` | another palette file (empty = the mod's `colors.css`) |
| `m3e.translucent`, `m3e.translucent-strength` | glass |
| `m3e.compact-solid` | solid compact sidebar instead of blurring the page under it (off by default) |
| `m3e.menu-tint` | menu tint: nearly solid (default), 85, 75 or 65% |
| `m3e.compact-tint` | compact sidebar tint: 30, 45, 60 (default), 75 or 90% |
| `zen.urlbar.behavior` | when search floats: on shortcuts and new tabs (Zen's default), always (also when clicking the address bar), or never |
| `m3e.search-dim-background` | replace the default search blur with a 28% dim layer |
| `m3e.search-show-suggestions` | show Zen’s suggestions immediately on open and after clearing the field (off by default) |
| `m3e.page-radius` | page corner radius (0–32 px); keep it ≤ your WM's corner radius minus the gap |
| `m3e.media-expanded` | always show the full media card |
| `m3e.essentials.width` / `.gap` / `.no-grow` / `.transparent` | essentials tiles |
| `m3e.favicon-size` | 16 / 18 / 20 px (default 20) |
| `m3e.dim-unloaded` | dim tabs that aren't loaded yet |
| `m3e.show-sidebar-scrollbar` | bring the scrollbar back |
| `m3e.system-font`, `m3e.reduced-motion` | system font; no springs |

## Limitations

- **Zen updates can break parts of it.** The mod styles Zen's own markup; it was built
  against Zen 1.25b.
- **Glass needs a blurring compositor.** On KDE (KWin), GNOME, sway or niri the window
  turns translucent but unblurred — keep glass off there. Per-compositor details in
  [`docs/compatibility.md`](docs/compatibility.md).
- **The compact sidebar's blur covers the page, not the desktop.** Under a transparent page
  (Zen Internet) it shows the palette's surface instead of your wallpaper. The search
  overlay and find bar stay opaque or nearly so.
- **The library button is placed in the top bar by CSS**, anchored right after the top
  bar's last button; its recent-downloads hover stack is off while it's up there. In
  compact mode with a separate top toolbar Zen moves that bar out of the sidebar, so the
  library stays in the sidebar's foot.
- **Without the script** there is no palette picker, live reload, page theming (`about:` pages, selected text on websites), folder preview, album art, scroll-edge
  fades, hidden scrollbar, popup motion or translations swap button. The floating
  field still opens and expands on input. Its extra headings, dates, clear button
  and exit animation require `m3e.uc.js`.

## Documentation

| | |
|---|---|
| [`docs/compatibility.md`](docs/compatibility.md) | what is generic, what is tied to ii / Hyprland, glass by compositor |
| [`docs/design.md`](docs/design.md) | tokens, where each M3E technique lives, type, elevation, motion |
| [`tests/README.md`](tests/README.md) | the sandboxed visual-test setup |
| [`CHANGELOG.md`](CHANGELOG.md) | every release |

## Contributing

```
src/           the stylesheet, one file per area (tokens, sidebar, urlbar, menus, …)
src/content/   styles for about: pages
m3e.uc.js      the optional runtime script
matugen/       the matugen template
palettes/      the picker's presets (JSON) → palettes.json
build.py       src/*.css → chrome.css, src/content/*.css → content.css, palettes/ → palettes.json; generates the palette, shapes and menu icons
tools/logo.py  regenerate the SVG and PNG marks in assets/logo/ with rsvg-convert
tools/         banner.py (this README's banner), release-banner.py (release announcement cards)
tests/         Marionette client and screenshot scenes
```

Edit `src/`, then run `./build.py` — never edit `chrome.css` or `content.css`. With the default symlink
install, restart Zen to see changes. Visual checks run in a sandboxed, headless Zen so
they never touch your own browser ([`tests/README.md`](tests/README.md)). Keep to the
rules in [`docs/design.md`](docs/design.md): tokens only, no lines or shadows, one
technique per place, nothing that loops.

## Credits

- **[Zen Browser](https://zen-browser.app)** and **[Sine](https://github.com/CosmoCreeper/Sine)**.
- **[SuperPins](https://github.com/CosmoCreeper/Zen-Themes/tree/main/SuperPins)** — the
  essentials and tab-row options are adapted from it (MIT, © 2025 JLBlk, CosmoCreeper and
  contributors).
- **[Transparent Zen](https://github.com/sameerasw/zen-themes/tree/main/TransparentZen)**
  and **Zen Internet** by [sameerasw](https://github.com/sameerasw) — glass builds on the
  same Zen prefs and works hand in hand with Zen Internet's site styles.
- **ii Quickshell shell** — the palette presets are its default themes, by P3DROVFX and
  vaguesyntax. They recreate schemes by their own authors, such as Catppuccin, Gruvbox,
  Nord, Dracula and Rosé Pine.
- **[matugen](https://github.com/InioX/matugen)** by InioX.
- **Google Sans Flex** and **Material 3 Expressive** by Google.
- **[illogical-impulse](https://github.com/end-4/dots-hyprland)** by end-4, the shell
  ii-p3drovfx grows from.

## License

[MIT](LICENSE). Google Sans Flex is © The Google Sans Flex Authors, under the
[SIL Open Font License 1.1](https://openfontlicense.org); it isn't stored in this
repository — the installer uses your copy or fetches the official one (with its `OFL.txt`).
