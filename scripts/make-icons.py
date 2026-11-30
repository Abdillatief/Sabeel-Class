#!/usr/bin/env python3
"""Build every app icon from assets/brand/sabeel-logo-source.png.

The source is the logo on a white background. We key the white out into an
alpha mask, tint the mark with a sky-blue gradient, and lay it on a deep navy
background (radial gradient + soft glow) so the icon reads well on both the
home screen and a dark task switcher.

Outputs:
  public/icon-512.png, icon-192.png, icon-maskable-512.png,
  apple-touch-icon.png, favicon.png
  android/app/src/main/res/mipmap-*/ic_launcher.png, ic_launcher_round.png,
  ic_launcher_foreground.png
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "brand" / "sabeel-logo-source.png"
PUB = ROOT / "public"
RES = ROOT / "android" / "app" / "src" / "main" / "res"

NAVY_CENTER = (23, 57, 91)
NAVY_EDGE = (6, 16, 30)
SKY_TOP = (216, 242, 255)
SKY_BOTTOM = (128, 212, 250)


def alpha_mask(rgb: Image.Image) -> Image.Image:
    r, g, b = rgb.split()
    minc = ImageChops.darker(ImageChops.darker(r, g), b)
    # White -> 0, coloured pixels -> their distance from white (slightly boosted).
    return ImageChops.invert(minc).point(lambda v: max(0, min(255, int((v - 6) * 1.6))))


def tinted_mark(rgb: Image.Image, box) -> Image.Image:
    """Crop `box`, tint it with the sky gradient and return RGBA."""
    crop = rgb.crop(box)
    alpha = alpha_mask(crop)
    w, h = crop.size
    grad = Image.new("RGB", (1, h))
    for y in range(h):
        t = y / max(1, h - 1)
        grad.putpixel(
            (0, y),
            tuple(round(SKY_TOP[i] + (SKY_BOTTOM[i] - SKY_TOP[i]) * t) for i in range(3)),
        )
    grad = grad.resize((w, h), Image.BILINEAR)
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    out.paste(grad, (0, 0), alpha)
    return out


def load_marks():
    rgb = Image.open(SRC).convert("RGB")
    w, h = rgb.size
    mask = alpha_mask(rgb).point(lambda v: 255 if v > 18 else 0)
    rows = [bool(mask.crop((0, y, w, y + 1)).getbbox()) for y in range(h)]

    bands, start = [], None
    for y, filled in enumerate(rows):
        if filled and start is None:
            start = y
        if not filled and start is not None:
            bands.append((start, y - 1))
            start = None
    if start is not None:
        bands.append((start, h - 1))

    # Merge bands separated by tiny gaps: dots above the emblem are separate
    # bands but belong to one mark.
    merged = []
    for band in bands:
        if merged and band[0] - merged[-1][1] <= 12:
            merged[-1] = (merged[-1][0], band[1])
        else:
            merged.append(list(band))
    merged = [tuple(b) for b in merged]

    emblem_band, word_band = merged[0], merged[-1]
    x0, _, x1, _ = mask.getbbox()
    emblem_box = (x0, emblem_band[0], x1, emblem_band[1] + 1)
    word_box = (x0, word_band[0], x1, word_band[1] + 1)
    full_box = (x0, emblem_band[0], x1, word_band[1] + 1)

    return tinted_mark(rgb, emblem_box), tinted_mark(rgb, word_box), tinted_mark(rgb, full_box)


def background(size: int) -> Image.Image:
    radial = Image.radial_gradient("L").resize((size, size), Image.BILINEAR)
    center = Image.new("RGB", (size, size), NAVY_CENTER)
    edge = Image.new("RGB", (size, size), NAVY_EDGE)
    bg = Image.composite(edge, center, radial).convert("RGBA")

    # Soft sky glow behind the mark.
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(glow)
    r = int(size * 0.34)
    d.ellipse(
        (size // 2 - r, int(size * 0.44) - r, size // 2 + r, int(size * 0.44) + r),
        fill=(43, 160, 220, 52),
    )
    glow = glow.filter(ImageFilter.GaussianBlur(size * 0.09))
    bg.alpha_composite(glow)

    # A barely-there halo ring, like a rising light.
    ring = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    dr = ImageDraw.Draw(ring)
    inset = int(size * 0.055)
    dr.ellipse(
        (inset, inset, size - inset, size - inset),
        outline=(128, 206, 246, 34),
        width=max(2, int(size * 0.0035)),
    )
    bg.alpha_composite(ring.filter(ImageFilter.GaussianBlur(size * 0.002)))
    return bg


def place(canvas: Image.Image, mark: Image.Image, width_frac: float, lift: float = 0.0):
    target_w = canvas.width * width_frac
    scale = target_w / mark.width
    mark = mark.resize((round(mark.width * scale), round(mark.height * scale)), Image.LANCZOS)
    x = (canvas.width - mark.width) // 2
    y = (canvas.height - mark.height) // 2 - int(canvas.height * lift)
    canvas.alpha_composite(mark, (x, y))
    return canvas


def square_icon(size: int, mark: Image.Image, width_frac: float, lift: float = 0.0) -> Image.Image:
    canvas = background(size)
    place(canvas, mark, width_frac, lift)
    return canvas.convert("RGB")


def rounded_icon(size: int, mark: Image.Image, width_frac: float, radius_frac=0.22) -> Image.Image:
    canvas = place(background(size), mark, width_frac)
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        (0, 0, size - 1, size - 1), radius=int(size * radius_frac), fill=255
    )
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(canvas, (0, 0), mask)
    return out


def round_icon(size: int, mark: Image.Image, width_frac: float) -> Image.Image:
    canvas = place(background(size), mark, width_frac)
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size - 1, size - 1), fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(canvas, (0, 0), mask)
    return out


def foreground(size: int, emblem: Image.Image) -> Image.Image:
    """Adaptive-icon foreground: transparent, mark inside the 66% safe circle."""
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    r = int(size * 0.26)
    ImageDraw.Draw(glow).ellipse(
        (size // 2 - r, size // 2 - r, size // 2 + r, size // 2 + r),
        fill=(43, 160, 220, 26),
    )
    canvas.alpha_composite(glow.filter(ImageFilter.GaussianBlur(size * 0.05)))
    place(canvas, emblem, 0.54)
    return canvas


def main():
    emblem, word, full = load_marks()

    # PWA / browser icons: full-bleed navy, mark centred.
    square_icon(512, full, 0.74).save(PUB / "icon-512.png")
    square_icon(192, full, 0.74).save(PUB / "icon-192.png")
    square_icon(512, full, 0.78).save(PUB / "icon-maskable-512.png")
    square_icon(180, full, 0.70).save(PUB / "apple-touch-icon.png")
    # Tiny sizes: the wordmark is unreadable, so use the emblem alone.
    square_icon(48, emblem, 0.90).save(PUB / "favicon.png")

    legacy = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
    for density, size in legacy.items():
        folder = RES / f"mipmap-{density}"
        rounded_icon(size, full, 0.76).save(folder / "ic_launcher.png")
        round_icon(size, full, 0.72).save(folder / "ic_launcher_round.png")

    adaptive = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
    for density, size in adaptive.items():
        foreground(size, emblem).save(RES / f"mipmap-{density}" / "ic_launcher_foreground.png")

    print("Icons written to public/ and android/app/src/main/res/")


if __name__ == "__main__":
    main()
