"""Cut the map layers into tiles for the web map.

Frame (L-EST97): E 640500-646500, N 6595500-6601700. Tiles are 1024 px JPEGs.
Zoom z has 16 / 2**z metres per pixel: z0 = 16 m, z4 = 1 m, z5 = 0.5 m (town core only).
Tile x counts from the west edge, y from the north edge of the frame.
Output: OUT/<layer>/<z>/<x>_<y>.jpg

Usage: python3 make_tiles.py MAPDIR OUT [layer ...]
"""
import os
import sys

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
E0, N0, E1, N1 = 640500, 6595500, 646500, 6601700
T = 1024

# name: (source file, finest zoom, jpeg quality, greyscale)
LAYERS = {
    "today": ("pohi_vr2.png", 4, 84, False),
    "photo2025": ("photo2025.jpg", 4, 80, False),
    "photo2022": ("of2022aero.jpg", 4, 74, False),
    "photo2012": ("of2012aero.jpg", 4, 74, False),
    "relief": ("relief_vat.png", 4, 80, True),
    "local": ("local.png", 4, 87, False),
    "photo1996": ("of1994-2000_2k.jpg", 4, 78, True),
    "map1978": ("nltopo_c63_10T.png", 4, 80, False),
    "photo1959": ("aero1959.jpg", 4, 80, True),
    "map1931": ("ew_25T.jpg", 3, 82, False),
    "map1897": ("yheverstakaart.jpg", 3, 82, False),
    "map1867": ("kolmeverstakaart_alt.jpg", 2, 88, False),
}


def blend_2025(mapdir):
    """Newest air photo: 2025 town flight, gaps filled from the 2024 flight."""
    out = os.path.join(mapdir, "photo2025.jpg")
    if os.path.exists(out):
        return
    import cv2
    a = np.asarray(Image.open(os.path.join(mapdir, "of2025asulad.jpg")).convert("RGB"))
    b = np.asarray(Image.open(os.path.join(mapdir, "of2024mets.jpg")).convert("RGB"))
    blank = ((a.min(axis=2) >= 250) | (a.max(axis=2) <= 4)).astype(np.uint8)
    blank = cv2.morphologyEx(blank, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(blank, 8)
    big = np.zeros_like(blank)
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] > 20000:
            big[lab == i] = 1
    big = cv2.dilate(big, np.ones((5, 5), np.uint8)).astype(bool)
    res = a.copy()
    res[big] = b[big]
    Image.fromarray(res).save(out, quality=92)
    print("photo2025: filled share", float(big.mean()))


def tiles(mapdir, outdir, name):
    src, zmax, q, grey = LAYERS[name]
    im = Image.open(os.path.join(mapdir, src)).convert("L" if grey else "RGB")
    partial = name in ("photo1959", "photo1996")
    if partial:
        # Only remove large blank regions touching the survey boundary.
        import cv2
        a = np.asarray(im)
        blank = (a < 6 if name == "photo1959" else a > 249).astype(np.uint8)
        _, labels, stats, _ = cv2.connectedComponentsWithStats(blank)
        border = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
        gaps = [i for i in border if i and stats[i, cv2.CC_STAT_AREA] > 10000]
        im = im.convert("RGBA")
        im.putalpha(Image.fromarray(np.where(np.isin(labels, gaps), 0, 255).astype(np.uint8)))
    total = 0
    count = 0
    for z in range(0, zmax + 1):
        res = 16.0 / (2 ** z)
        W, H = int(round((E1 - E0) / res)), int(round((N1 - N0) / res))
        lvl = im if (im.width, im.height) == (W, H) else im.resize((W, H), Image.LANCZOS)
        d = os.path.join(outdir, name, str(z))
        os.makedirs(d, exist_ok=True)
        for ty in range(0, (H + T - 1) // T):
            for tx in range(0, (W + T - 1) // T):
                tile = Image.new(lvl.mode, (T, T), 0 if partial else 255 if grey else (255, 255, 255))
                tile.paste(lvl.crop((tx * T, ty * T, min(W, (tx + 1) * T), min(H, (ty + 1) * T))), (0, 0))
                p = os.path.join(d, "%d_%d.%s" % (tx, ty, "webp" if partial else "jpg"))
                tile.save(p, quality=q, optimize=True)
                total += os.path.getsize(p)
                count += 1
    print("%-10s tiles %3d  %.1f MB" % (name, count, total / 1e6), flush=True)


if __name__ == "__main__":
    mapdir, outdir = sys.argv[1], sys.argv[2]
    names = sys.argv[3:] or list(LAYERS)
    if "photo2025" in names:
        blend_2025(mapdir)
    for n in names:
        tiles(mapdir, outdir, n)
