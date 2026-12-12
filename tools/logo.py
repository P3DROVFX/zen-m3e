#!/usr/bin/env python3
"""Build the Zen M3E SVG and transparent PNG set with rsvg-convert."""
from pathlib import Path
import subprocess

OUT = Path(__file__).resolve().parents[1] / "assets" / "logo"
HONEY = (214, 128, 24)
LIGHT = (255, 205, 130)
INK = (40, 22, 4)
PURPLE = (98, 54, 164)
WHITE = (255, 255, 255)
SHAPES = {
    "circle": '<circle cx="64" cy="64" r="64"/>',
    # Continuous corners with a horizontal or vertical tangent at each axis.
    "squircle": '<path d="M64 0C114 0 128 14 128 64S114 128 64 128 0 114 0 64 14 0 64 0Z"/>',
}


def colour(rgb):
    return "currentColor" if rgb is None else "#%02X%02X%02X" % rgb


def export(name, fg, shape=None, bg=None):
    layers = []
    if shape:
        layers.append(SHAPES[shape].replace("/>", f' fill="{colour(bg)}"/>'))
    transform = ' transform="translate(20 20) scale(.6875)"' if shape else ""
    layers.append(f'''<g{transform}>
    <path d="M64 15V113M20 89L108 39M20 39L64 64" fill="none" stroke="{colour(fg)}" stroke-linecap="round" stroke-width="24"/>
    <circle cx="105" cy="90" r="13" fill="{colour(fg)}"/>
  </g>''')
    body = "\n  ".join(layers)
    svg = OUT / f"zen-m3e{name}.svg"
    svg.write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  {body}
</svg>
''', encoding="utf-8")
    subprocess.run(["rsvg-convert", "-w", "1024", "-o", svg.with_suffix(".png"), svg], check=True)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    export("", PURPLE)
    export("-symbolic", None)
    export("-white", WHITE)
    export("-orange", HONEY)
    export("-honey", LIGHT)
    for shape in SHAPES:
        export(f"-{shape}", WHITE, shape, PURPLE)
        export(f"-orange-{shape}", INK, shape, HONEY)
        export(f"-honey-{shape}", INK, shape, LIGHT)
