"""Cut the same window out of several map layers and put them side by side, with a coordinate grid.

    python3 view.py OUT.jpg E0 N0 E1 N1 SCALE layer1 layer2 ...

Layers are image files in MAPDIR covering BBOX (see below); SCALE is output pixels per metre.
Grid lines every 100 m (or 500 m for big windows), labelled with the last digits of L-EST97 coordinates.
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

Image.MAX_IMAGE_PIXELS = None
MAPDIR = os.environ.get("MAPDIR", "/tmp/claude-0/s/683972018912/scratchpad/maps")
BBOX = (640500, 6595500, 646500, 6601700)


def find(layer):
    for ext in (".png", ".jpg"):
        p = os.path.join(MAPDIR, layer + ext)
        if os.path.exists(p):
            return p
    raise SystemExit("no layer file for " + layer)


def window(layer, e0, n0, e1, n1, scale):
    im = Image.open(find(layer)).convert("RGB")
    rx = im.width / (BBOX[2] - BBOX[0])
    ry = im.height / (BBOX[3] - BBOX[1])
    box = (int((e0 - BBOX[0]) * rx), int((BBOX[3] - n1) * ry), int((e1 - BBOX[0]) * rx), int((BBOX[3] - n0) * ry))
    c = im.crop(box)
    return c.resize((int((e1 - e0) * scale), int((n1 - n0) * scale)), Image.LANCZOS)


def grid(c, e0, n0, e1, n1, scale, label):
    d = ImageDraw.Draw(c, "RGBA")
    step = 100 if (e1 - e0) <= 1600 else 500
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 13)
        big = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 18)
    except Exception:
        font = big = ImageFont.load_default()
    e = (int(e0) // step + 1) * step
    while e < e1:
        x = (e - e0) * scale
        d.line([(x, 0), (x, c.height)], fill=(255, 0, 0, 110), width=1)
        d.text((x + 2, 2), str(int(e))[-4:] if step == 100 else str(int(e))[:4], fill=(255, 0, 0, 255), font=font)
        e += step
    n = (int(n0) // step + 1) * step
    while n < n1:
        y = (n1 - n) * scale
        d.line([(0, y), (c.width, y)], fill=(255, 0, 0, 110), width=1)
        d.text((2, y + 2), str(int(n))[-4:] if step == 100 else str(int(n))[:5], fill=(255, 0, 0, 255), font=font)
        n += step
    d.rectangle([(0, c.height - 26), (len(label) * 11 + 10, c.height)], fill=(0, 0, 0, 200))
    d.text((5, c.height - 24), label, fill=(255, 255, 0, 255), font=big)
    return c


def main():
    out = sys.argv[1]
    e0, n0, e1, n1 = (float(v) for v in sys.argv[2:6])
    scale = float(sys.argv[6])
    layers = sys.argv[7:]
    panels = [grid(window(l, e0, n0, e1, n1, scale), e0, n0, e1, n1, scale, l) for l in layers]
    cols = 2 if len(panels) > 1 else 1
    if len(panels) > 4:
        cols = 3
    rows = (len(panels) + cols - 1) // cols
    w, h = panels[0].size
    sheet = Image.new("RGB", (cols * w + (cols - 1) * 4, rows * h + (rows - 1) * 4), (255, 255, 255))
    for i, p in enumerate(panels):
        sheet.paste(p, ((i % cols) * (w + 4), (i // cols) * (h + 4)))
    sheet.save(out, quality=88)
    print(out, sheet.size)


if __name__ == "__main__":
    main()
