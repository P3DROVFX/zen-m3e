#!/usr/bin/env python3
"""Render the release card with Pillow, NumPy, fonts/GoogleSansFlex.ttf
and Material Symbols Rounded (resolved through fontconfig).
"""
import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from logo import HONEY, INK, LIGHT, OUT as LOGOS

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "releases"
FONT = ROOT / "fonts" / "GoogleSansFlex.ttf"
VERSION = json.loads((ROOT / "theme.json").read_text())["version"]
FOOTER = "github.com/P3DROVFX/zen-m3e"
W, H, S = 1920, 1000, 2
CREAM = (255, 240, 220)
# Material Symbols code points keep the icons independent of ligature support.
ROWS = [
    [("e40a", "51 palettes"), ("e920", "Corner radius"), ("e8b6", "Search on open pages")],
    [("e051", "Browser pages"), ("e53b", "Glass pages"), ("e262", "Selected text")],
    [("e88e", "Status panel"), ("e834", "Menu checkmarks"), ("e14b", "Disabled items")],
    [("e89e", "Glance badges"), ("e3b6", "Album art"), ("e5d3", "Space dots")],
]


def face(size, wght=400, wdth=100, rond=100, slnt=0):
    f = ImageFont.truetype(str(FONT), size)
    # By axis name: builds differ (google/fonts has no GRAD axis, end-4's has).
    want = {b"Optical Size": min(max(size / S, 6), 144), b"Width": wdth, b"Weight": wght,
            b"Grade": 0, b"Roundness": rond, b"Slant": slnt}
    f.set_variation_by_axes([want.get(a["name"], a["default"]) for a in f.get_variation_axes()])
    return f


def background():
    # Soft, nested arches wrap around the badge. Sample the same field
    # again at dot centres for a staggered halftone with variable radii.
    def field(x, y):
        r = np.hypot((x - 1580 + (y - 260) * .34) * .82, y - 260)
        arches = np.exp(-((r - 286) / 94)**2) + .68 * np.exp(-((r - 515) / 62)**2)
        wave = np.exp(-((y - 950 + 210 * np.sin(x / 285)) / 180)**2)
        return arches + .48 * wave + .35 * np.exp(-((x + y - 50) / 240)**2)

    y, x = np.ogrid[:H, :W]
    glow = field(x, y)
    glow *= 1 - .88 * np.exp(-((x - 1030) / 450)**4 - ((y - 180) / 266)**4)
    glow *= 1 - .84 * np.exp(-((x - 1590) / 460)**4 - ((y - 860) / 185)**4)
    return halftone(glow)


def halftone(glow):
    """Turn a brightness field (one value per pixel) into the dotted amber backdrop."""
    h, w = glow.shape
    base = np.array((20, 11, 5))
    rgb = base + (HONEY - base) * (.62 * glow[..., None])
    rgb += np.random.default_rng(7).normal(0, 1.8, (h, w, 1))
    img = Image.fromarray(rgb.clip(0, 255).astype("uint8")).resize((w*S, h*S), Image.BICUBIC)
    draw = ImageDraw.Draw(img, "RGBA")
    for y in range(0, h, 12):
        for x in range(y % 24 // 2, w, 12):
            v = glow[y, x]
            if v < .13:
                continue
            r = 4.3 * S * v
            draw.ellipse((x*S-r, y*S-r, x*S+r, y*S+r), fill=LIGHT + (int(125*v),))
    return img.convert("RGBA")


def mark(img, x, y, size):
    with Image.open(LOGOS / "zen-m3e-orange-squircle.png") as icon:
        img.alpha_composite(icon.resize((size*S, size*S), Image.LANCZOS), (x*S, y*S))


def main():
    img = background()
    draw = ImageDraw.Draw(img)
    mark(img, 1390, 70, 380)
    draw.text((77*S, 70*S), "zen-m3e", font=face(195*S, 860, 129), fill=CREAM, anchor="lt")
    draw.text((84*S, 285*S), "Material 3 Expressive for Zen", font=face(62*S, 240, 132, 0),
              fill=CREAM, anchor="lt")

    path = subprocess.check_output(["fc-match", "-f", "%{file}", "Material Symbols Rounded"], text=True)
    symbols = ImageFont.truetype(path, 34*S)
    if symbols.getname()[0] != "Material Symbols Rounded":
        raise RuntimeError("Install Material Symbols Rounded to draw the feature icons")
    label = face(28*S, 600, 108)
    for i, row in enumerate(ROWS):
        x, y = 84*S, (545 + i*83)*S
        for code, text in row:
            width = 92*S + draw.textlength(text, font=label)
            draw.rounded_rectangle((x, y, x+width, y+68*S), 34*S, fill=CREAM)
            draw.text((x+39*S, y+34*S), chr(int(code, 16)), font=symbols, anchor="mm", fill=INK)
            draw.text((x+66*S, y+34*S), text, font=label, anchor="lm", fill=INK)
            x += width + 14*S
        assert x < 1230*S, "Rebalance the feature rows"

    draw.text((1840*S, 735*S), VERSION, font=face(160*S, 860, 130), fill=LIGHT, anchor="rt")
    foot = face(31*S, 550, 107)
    mark(img, 1836 - round(draw.textlength(FOOTER, font=foot)/S) - 57, 869, 44)
    draw.text((1836*S, 891*S), FOOTER, font=foot, fill=CREAM, anchor="rm")
    OUT.mkdir(parents=True, exist_ok=True)
    img.convert("RGB").resize((W, H), Image.LANCZOS).save(OUT / f"zen-m3e-{VERSION}.png")


if __name__ == "__main__":
    main()
