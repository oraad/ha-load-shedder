#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.12"
# dependencies = ["pillow>=11"]
# ///
"""Check the brand PNGs against the Home Assistant brands rules."""

from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

BRAND = Path(__file__).resolve().parent.parent / "custom_components" / "load_shedder" / "brand"
ALLOWED = {
    f"{p}{n}{s}.png" for p in ("", "dark_") for n in ("icon", "logo") for s in ("", "@2x")
}
EXPECTED = {"icon.png": 256, "icon@2x.png": 512, "dark_icon.png": 256, "dark_icon@2x.png": 512}


def main() -> int:
    errors: list[str] = []
    files = {p.name for p in BRAND.glob("*")}
    errors += [f"unexpected file {n}" for n in sorted(files - ALLOWED)]
    errors += [f"missing {n}" for n in sorted(set(EXPECTED) - files)]
    for name, size in EXPECTED.items():
        path = BRAND / name
        if not path.exists():
            continue
        with Image.open(path) as im:
            if im.format != "PNG" or im.size != (size, size):
                errors.append(f"{name}: {im.format} {im.size}, want PNG {size}x{size}")
            rgba = im.convert("RGBA")
            if rgba.getchannel("A").getextrema()[0] != 0:
                errors.append(f"{name}: no transparent pixels")
            if rgba.getchannel("A").getbbox() is None:
                errors.append(f"{name}: empty")
            else:
                l, t, r, b = rgba.getchannel("A").getbbox()
                if min(l, t, size - r, size - b) > size // 16:
                    errors.append(f"{name}: not trimmed, bbox {l, t, r, b}")
    print("\n".join(errors) or "brand OK")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
