#!/usr/bin/env python3
"""Regenerate favicon pack from images/logo.png with tight crop."""
from __future__ import annotations

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
LOGO = ROOT / "images" / "logo.png"
OUT = ROOT / "favicon_io"
SIZES = (16, 32, 48, 180, 192, 512)
BG = (7, 24, 38, 255)  # #071826 — theme-color


def content_bbox(im: Image.Image) -> tuple[int, int, int, int]:
    rgba = im.convert("RGBA")
    px = rgba.load()
    w, h = rgba.size
    minx, miny, maxx, maxy = w, h, 0, 0
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 20 and (r + g + b) > 40:
                minx = min(minx, x)
                miny = min(miny, y)
                maxx = max(maxx, x)
                maxy = max(maxy, y)
    if maxx <= minx:
        return 0, 0, w, h
    return minx, miny, maxx + 1, maxy + 1


def square_crop(im: Image.Image, pad_ratio: float = 0.08) -> Image.Image:
    x0, y0, x1, y1 = content_bbox(im)
    cw, ch = x1 - x0, y1 - y0
    side = max(cw, ch)
    pad = int(side * pad_ratio)
    side += pad * 2
    cx = (x0 + x1) // 2
    cy = (y0 + y1) // 2
    left = max(0, cx - side // 2)
    top = max(0, cy - side // 2)
    right = min(im.width, left + side)
    bottom = min(im.height, top + side)
    left = max(0, right - side)
    top = max(0, bottom - side)
    cropped = im.crop((left, top, right, bottom))
    square = Image.new("RGBA", (side, side), BG)
    ox = (side - cropped.width) // 2
    oy = (side - cropped.height) // 2
    square.paste(cropped, (ox, oy), cropped if cropped.mode == "RGBA" else None)
    return square


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    logo = Image.open(LOGO).convert("RGBA")
    master = square_crop(logo).resize((512, 512), Image.Resampling.LANCZOS)

    for size in SIZES:
        img = master.resize((size, size), Image.Resampling.LANCZOS)
        if size in (16, 32, 48):
            img.save(OUT / f"favicon-{size}x{size}.png", optimize=True)
        if size == 180:
            img.save(OUT / "apple-touch-icon.png", optimize=True)
        if size == 192:
            img.save(OUT / "android-chrome-192x192.png", optimize=True)
        if size == 512:
            img.save(OUT / "android-chrome-512x512.png", optimize=True)

    master.resize((48, 48), Image.Resampling.LANCZOS).save(
        OUT / "favicon.ico",
        format="ICO",
        sizes=[(16, 16), (32, 32), (48, 48)],
    )
    (OUT / "favicon.ico").read_bytes()  # ensure written
    root_ico = ROOT / "favicon.ico"
    root_ico.write_bytes((OUT / "favicon.ico").read_bytes())

    manifest = """{
  "name": "Тур в Казань",
  "short_name": "Тур в Казань",
  "icons": [
    {
      "src": "android-chrome-192x192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "android-chrome-512x512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ],
  "theme_color": "#071826",
  "background_color": "#071826",
  "display": "standalone"
}
"""
    (OUT / "site.webmanifest").write_text(manifest, encoding="utf-8")
    print("Generated favicons in", OUT)
    print("Copied favicon.ico to", root_ico)


if __name__ == "__main__":
    main()
