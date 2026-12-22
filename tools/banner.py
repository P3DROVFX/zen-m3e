#!/usr/bin/env python3
"""Render assets/hero-banner.jpg, the README introduction, from docs/screenshots/browser.png.

A tall version of the release card (tools/release-banner.py): same backdrop, type and
pills, around one full-window screenshot of the mod.
"""
import importlib
import subprocess

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from logo import HONEY, INK, LIGHT

card = importlib.import_module("release-banner")
ROOT, S, CREAM, face = card.ROOT, card.S, card.CREAM, card.face
W, H, PAD = 1920, 2121, 84
SHOT_Y = 730
INTRO = ["A Sine mod that redraws the whole browser: live colours from your",
         "wallpaper, shapes that morph and motion that springs."]
# Material Symbols code points, as in the release card.
ROWS = [
    [("e1bc", "Live matugen colours"), ("e51c", "Light and dark"), ("e40a", "51 palettes"), ("e920", "Corner radius"), ("e30a", "Linux & Windows")],
    [("e8b6", "Floating search"), ("e2c7", "Tab folders"), ("e8f0", "Spaces"), ("e405", "Media player"), ("e051", "Browser pages"), ("e5d2", "Menus")],
    [("e262", "Google Sans Flex"), ("e71c", "Spring motion"), ("e8d4", "Ctrl+Tab cards"), ("e89e", "Little Zen"), ("e02f", "Library"), ("e53b", "Glass")],
]


def background():
    y, x = np.ogrid[:H, :W]

    def arches(cx, cy, r1, r2):
        r = np.hypot((x - cx + (y - cy) * .34) * .82, y - cy)
        return np.exp(-((r - r1) / 94)**2) + .68 * np.exp(-((r - r2) / 62)**2)

    glow = arches(1580, 260, 286, 515) + .8 * arches(240, H - 140, 300, 540)
    glow += .3 * np.exp(-((y - H / 2 - 165 + 260 * np.sin(x / 330)) / 230)**2)
    # Keep the text quiet: title, introduction and pills.
    glow *= 1 - .9 * np.exp(-((x - 720) / 780)**4 - ((y - 330) / 330)**4)
    glow *= 1 - .7 * np.exp(-((x - 960) / 900)**6 - ((y - H + 320) / 190)**4)
    return card.halftone(glow)


def main():
    img = background()
    draw = ImageDraw.Draw(img)
    card.mark(img, 1456, 84, 380)
    draw.text((77*S, 84*S), "zen-m3e", font=face(208*S, 860, 129), fill=CREAM, anchor="lt")
    draw.text((PAD*S, 318*S), "Material 3 Expressive for Zen", font=face(64*S, 240, 132, 0),
              fill=CREAM, anchor="lt")
    for i, line in enumerate(INTRO):
        draw.text((PAD*S, (490 + i*56)*S), line, font=face(38*S, 480, 104), fill=LIGHT, anchor="lt")

    # The window, with the hairline the mod gives floating surfaces.
    shot = Image.open(ROOT / "docs" / "screenshots" / "browser.png").convert("RGB")
    w = (W - 2*PAD) * S
    h = round(w * shot.height / shot.width)
    box = (PAD*S, SHOT_Y*S, PAD*S + w, SHOT_Y*S + h)
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, w-1, h-1), 34*S, fill=255)
    img.paste(shot.resize((w, h), Image.LANCZOS), box[:2], mask)
    line = 3*S
    draw.rounded_rectangle((box[0]-line, box[1]-line, box[2]+line, box[3]+line), 37*S,
                           outline=tuple(int(v) for v in HONEY), width=line)

    path = subprocess.check_output(["fc-match", "-f", "%{file}", "Material Symbols Rounded"], text=True)
    symbols = ImageFont.truetype(path, 36*S)
    if symbols.getname()[0] != "Material Symbols Rounded":
        raise RuntimeError("Install Material Symbols Rounded to draw the feature icons")
    label = face(30*S, 600, 108)
    top = box[3] + 60*S
    for i, row in enumerate(ROWS):
        x, y = PAD*S, top + i*88*S
        for code, text in row:
            width = 96*S + draw.textlength(text, font=label)
            draw.rounded_rectangle((x, y, x+width, y+72*S), 36*S, fill=CREAM)
            draw.text((x+41*S, y+36*S), chr(int(code, 16)), font=symbols, anchor="mm", fill=INK)
            draw.text((x+69*S, y+36*S), text, font=label, anchor="lm", fill=INK)
            x += width + 14*S
        assert x < (W - PAD + 14)*S, f"Rebalance row {i + 1}"

    foot = face(34*S, 550, 107)
    card.mark(img, PAD, H - 118, 48)
    draw.text(((PAD+64)*S, (H-94)*S), card.FOOTER, font=foot, fill=CREAM, anchor="lm")
    img.convert("RGB").resize((W, H), Image.LANCZOS).save(
        ROOT / "assets" / "hero-banner.jpg", quality=92, subsampling=0, optimize=True, progressive=True)


if __name__ == "__main__":
    main()
