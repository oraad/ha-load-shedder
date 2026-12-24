#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.12"
# dependencies = ["resvg-py==0.2.6", "pillow>=11"]
# ///
"""Render brand/src/*.svg into custom_components/load_shedder/brand/*.png.

Run: uv run tools/build_brand.py
"""

from __future__ import annotations

import io
from pathlib import Path

import resvg_py
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "brand" / "src"
OUT = ROOT / "custom_components" / "load_shedder" / "brand"
SIZES = {"": 256, "@2x": 512}


def render(svg: Path, size: int) -> Image.Image:
    data = resvg_py.svg_to_bytes(svg_path=str(svg), width=size, height=size)
    return Image.open(io.BytesIO(bytes(data))).convert("RGBA")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for svg in sorted(SRC.glob("*.svg")):
        for suffix, size in SIZES.items():
            target = OUT / f"{svg.stem}{suffix}.png"
            render(svg, size).save(target, optimize=True)
            print(f"wrote {target.relative_to(ROOT)} ({size}x{size})")


if __name__ == "__main__":
    main()
