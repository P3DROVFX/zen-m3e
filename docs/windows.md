# Windows setup

Use a recent Zen with [Sine](https://github.com/CosmoCreeper/Sine). Open Zen once after
installing Sine. Check **about:support → Profile Folder** if you have multiple profiles.
Close all Zen windows before running the installer.

## Install

Extract the whole archive. From PowerShell in the extracted directory run

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1
```

The command uses Windows PowerShell 5.1. PowerShell 7 users can substitute `pwsh`.
The execution policy applies to that process only. If Windows blocks a downloaded file,
review the script before running `Unblock-File .\install.ps1`. No administrator rights,
Git, Python, Bash, Quickshell or font installation are required.

The installer reads `%APPDATA%\zen\profiles.ini` and scans `%APPDATA%\zen\Profiles`.
It accepts relative and absolute paths. With multiple Sine profiles, or a portable Zen,
pass the exact profile directory, replacing the example below.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 -ProfilePath 'D:\Zen Profiles\Work'
```

Files go into `<profile>\chrome\sine-mods\m3-expressive`. Sine's `mods.json` registers
the copy as a local mod. The installer leaves `user.js`, other chrome rules and Windows
settings alone, and `prefs.js` too unless you pass `-EnableScript`. Start Zen and open **Settings → Sine → M3 Expressive**.
Disable conflicting themes such as SuperPins, MatugenZen and Transparent Zen.

**Script.** The palette picker, live palette reload, folder previews, album art and
adaptive scroll fades use `m3e.uc.js`, which is off until you allow it. Sine's `sine.allow-unsafe-js` preference permits scripts
from local mods, including other installed mods. If you trust them all, set it to `true`
in `about:config` and restart Zen, or run the installer with `-EnableScript`. The CSS
also works on its own.

## Colours and corners

With the script on, open the app menu and choose **Palettes and corners**. Pick a palette,
create one from a colour, or import or paste JSON; choose light or dark; drag *Corners*.
Everything applies at once. Without the script, **Corner radius of every component** in
**Sine → M3 Expressive** still works.

Your own palettes are JSON files in `<profile>\chrome\m3e-palettes`; updates don't touch
them. See [the format](../README.md#palettes-and-corners).

If the sidebar doesn't animate, check **Windows Settings → Accessibility → Visual effects →
Animation effects**: Zen and this mod follow it.

## Glass on Windows 11

1. Turn on **Windows Settings → Personalization → Colors → Transparency effects**.
2. In **Zen Settings → Appearance → Window backdrop**, select **Mica**, **Mica Alt**
   or **Acrylic**, when available.
3. In **Sine → M3 Expressive**, enable **Show the Windows 11 backdrop**. Start with
   **Medium** tint. Try **Light** to expose more of the material.

[Mica](https://learn.microsoft.com/en-us/windows/apps/design/style/mica) picks up the
wallpaper colour. For a frosted blur try [Acrylic](https://learn.microsoft.com/en-us/windows/apps/develop/ui/materials).
Windows controls availability and can switch to a solid surface in battery saver or
when the window is inactive. If Zen has no native backdrop, the theme stays opaque.
The mod also skips glass with forced colours or reduced transparency. Menus have a
separate option and require native popup material support. Keep transparent web pages
off unless you explicitly want site transparency.

## Colours and font

The built-in amber palette works offline. Fresh Windows installs default to **Follow
the system**. With matugen 4 on PATH, add one of these arguments to the install command.

```powershell
-Source '#6750a4'
-Source 'C:\Users\Alex\Pictures\wallpaper.jpg'
```

Both schemes are generated in the installed mod's `colors.css`. The installer uses an
isolated matugen config. Run again with a new source to change colours. There is no
wallpaper watcher. For an existing matugen workflow, point your own template at
`matugen/zen-m3e.css` inside the installed mod and output to its `colors.css`.

Google Sans Flex stays inside the mod. The installer uses the previous copy, a bundled
font with its OFL licence if supplied, or a SHA-256 checked download from google/fonts.
Use `-NoFontDownload` to skip network access. Without the font, Windows uses the
fallback stack.

## Update or remove

**Update** by extracting the new ZIP into a fresh directory, or running
`git pull --ff-only` in a Git checkout. Close Zen and rerun the same install command
from the new version. A local copy needs this step after each update. Omit `-Source`
to retain the current palette. The installer preserves the font, Sine's enabled state
and your profile preferences.

**Remove** with Zen closed, adding `-ProfilePath` if necessary.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 -Uninstall
```

Previous files and registry snapshots stay in `<profile>\m3e-backups\<unique-id>`.
After checking the installation, you can delete older backups. To restore custom
files, copy them from the previous mod folder while Zen is closed. Restoring an old
`mods.json` also rolls back any later changes to other mods.
