"""Turn the full-body portraits into transparent figures.

Each source is generated on a flat chroma-green background, so keying is
dependable: a pixel is background when it is close to the green sampled from
the border *and* reachable from the border through similar pixels (never a
green pocket inside the character). The edge is eroded a little to drop the
green fringe, the result is cropped to the figure and saved small.

Output: public/avatars/full/avatar-N.webp (transparent) and
        public/avatars/full/_contact-sheet.png (magenta = transparent).
Run with: python scripts/make-full-body-avatars.py
"""

import os
from collections import deque

from PIL import Image, ImageFilter

SRC_DIR = os.path.join("assets", "avatar-sources", "full-body")
DIR = os.path.join("public", "avatars", "full")
# Every generation produces its own shade of green, so the key is measured
# from each image's own border: green-ness is judged by hue and saturation
# around that shade (the green light bouncing onto jeans or a white shirt is
# pale or shifted, so it survives), with a small colour-distance backstop
# for pixels that are essentially the wall itself.
HUE_SPREAD = 26  # +/- around the measured hue (PIL 0-255 scale)
SATURATION_FACTOR = 0.6
VALUE_FACTOR = 0.5
DISTANCE_BACKSTOP = 46
HEIGHT = 480


def border_colour(px, w, h):
    samples = []
    for x in range(0, w, 5):
        samples += [px[x, 0], px[x, h - 1]]
    for y in range(0, h, 5):
        samples += [px[0, y], px[w - 1, y]]
    samples.sort(key=lambda c: c[1] - (c[0] + c[2]) / 2)
    return samples[len(samples) // 2]


def cut(path, out_path):
    image = Image.open(path).convert("RGB")
    w, h = image.size
    px = image.load()
    hsv = image.convert("HSV").load()
    bg_rgb = border_colour(px, w, h)
    bg_hsv = Image.new("RGB", (1, 1), bg_rgb).convert("HSV").getpixel((0, 0))
    hue0, sat0, val0 = bg_hsv
    lo, hi = hue0 - HUE_SPREAD, hue0 + HUE_SPREAD

    is_green = bytearray(w * h)
    for y in range(h):
        for x in range(w):
            hue, sat, val = hsv[x, y]
            close_rgb = (
                abs(px[x, y][0] - bg_rgb[0])
                + abs(px[x, y][1] - bg_rgb[1])
                + abs(px[x, y][2] - bg_rgb[2])
                <= DISTANCE_BACKSTOP
            )
            if close_rgb or (
                lo <= hue <= hi
                and sat >= sat0 * SATURATION_FACTOR
                and val >= val0 * VALUE_FACTOR
            ):
                is_green[y * w + x] = 1

    seen = bytearray(w * h)
    queue = deque()

    def push(x, y):
        if not seen[y * w + x] and is_green[y * w + x]:
            seen[y * w + x] = 1
            queue.append((x, y))

    for x in range(w):
        push(x, 0)
        push(x, h - 1)
    for y in range(h):
        push(0, y)
        push(w - 1, y)

    while queue:
        x, y = queue.popleft()
        if x > 0:
            push(x - 1, y)
        if x < w - 1:
            push(x + 1, y)
        if y > 0:
            push(x, y - 1)
        if y < h - 1:
            push(x, y + 1)

    alpha = Image.new("L", (w, h), 255)
    alpha_px = alpha.load()
    for y in range(h):
        for x in range(w):
            if seen[y * w + x]:
                alpha_px[x, y] = 0

    # Erode then feather: removes the green rim left by the key.
    alpha = alpha.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(0.6))

    figure = image.convert("RGBA")
    figure.putalpha(alpha)
    # Spill suppression on the rim only: the green wall bounces onto the edge
    # of a cut-out, and that green cast is what makes it look pasted. Interior
    # pixels are never touched, so green clothing keeps its colour.
    pixels = figure.load()
    alpha_px = alpha.load()
    for y in range(h):
        for x in range(w):
            if not alpha_px[x, y]:
                continue
            if (
                (x > 0 and not alpha_px[x - 1, y])
                or (x < w - 1 and not alpha_px[x + 1, y])
                or (y > 0 and not alpha_px[x, y - 1])
                or (y < h - 1 and not alpha_px[x, y + 1])
            ):
                r, g, b, a = pixels[x, y]
                if g > r or g > b:
                    pixels[x, y] = (r, (r + b) // 2, b, a)
    box = figure.getbbox()
    if box:
        figure = figure.crop(box)
    scale = HEIGHT / figure.height
    figure = figure.resize((max(1, round(figure.width * scale)), HEIGHT), Image.LANCZOS)
    figure.save(out_path, "WEBP", quality=84, method=6)
    kept = sum(1 for a in figure.getchannel("A").getdata() if a > 24) / (figure.width * figure.height)
    return kept, figure, bg_rgb


# The picker and the header still want a round head-and-shoulders picture for
# each character, so the top of every figure becomes one when it is missing.
PORTRAIT_BG = (233, 239, 247)


def write_portrait(figure, out_path, size=256):
    crop_h = max(1, round(figure.height * 0.46))
    crop_w = min(figure.width, round(crop_h * 0.92))
    left = (figure.width - crop_w) // 2
    head = figure.crop((left, 0, left + crop_w, crop_h))
    canvas = Image.new("RGB", (size, size), PORTRAIT_BG)
    head = head.resize((size, round(head.height * size / head.width)), Image.LANCZOS)
    if head.height > size:
        head = head.crop((0, 0, size, size))
    canvas.paste(head, (0, 0), head)
    canvas.save(out_path, "JPEG", quality=90)


def contact_sheet(images):
    cols, pad = 5, 8
    height = max(im.height for im in images)
    width = max(im.width for im in images)
    rows = (len(images) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * (width + pad) + pad, rows * (height + pad) + pad), (255, 0, 255))
    for i, im in enumerate(images):
        x = pad + (i % cols) * (width + pad) + (width - im.width) // 2
        y = pad + (i // cols) * (height + pad) + (height - im.height)
        sheet.paste(im, (x, y), im)
    sheet.save(os.path.join(DIR, "_contact-sheet.png"))


def main():
    images = []
    for n in range(1, 40):
        src = os.path.join(SRC_DIR, f"avatar-{n}.jpg")
        if not os.path.exists(src):
            continue
        kept, figure, bg = cut(src, os.path.join(DIR, f"avatar-{n}.webp"))
        portrait = os.path.join("public", "avatars", f"avatar-{n}.jpg")
        if not os.path.exists(portrait):
            write_portrait(figure, portrait)
        images.append(figure)
        print(f"avatar-{n}.webp  {figure.width}x{figure.height}  figure={kept:.0%}  bg=rgb{bg}")
    if images:
        contact_sheet(images)


if __name__ == "__main__":
    main()
