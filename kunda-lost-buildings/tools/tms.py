"""Fetch historical air-photo mosaics from the Estonian Land Board photo store (fotoladu.maaruum.ee).

The mosaics are TMS tile sets on the national L-EST97 grid:
origin (40500, 5993000), 256 px tiles, y counted from the south.

    from tms import fetch_tms
    img = fetch_tms("https://fotoladu.maaruum.ee/data/tms/aerofotod/GK/1959", (640500, 6595500, 646500, 6601700), zoom=12)
"""
import io
import sys
from concurrent.futures import ThreadPoolExecutor

import requests
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
RES = [4000, 2000, 1000, 500, 250, 125, 62.5, 31.25, 15.625, 7.8125, 3.90625, 1.953125,
       0.9765625, 0.48828125, 0.244140625]
OX, OY = 40500, 5993000
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) history-map-research"}


def _tile(url):
    for _ in range(3):
        try:
            r = requests.get(url, headers=UA, timeout=60)
            if r.status_code == 200 and r.headers.get("content-type", "").startswith("image"):
                return Image.open(io.BytesIO(r.content)).convert("RGB")
            if r.status_code == 404:
                return None
        except Exception:
            pass
    return None


def fetch_tms(path, bbox, zoom, out_res=None):
    """Mosaic the tiles covering bbox=(minx, miny, maxx, maxy); returns (image, (minx, miny, maxx, maxy) of image)."""
    r = RES[zoom]
    span = 256 * r
    minx, miny, maxx, maxy = bbox
    tx0, tx1 = int((minx - OX) // span), int((maxx - OX - 1e-6) // span)
    ty0, ty1 = int((miny - OY) // span), int((maxy - OY - 1e-6) // span)
    W, H = (tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256
    canvas = Image.new("RGB", (W, H), (0, 0, 0))
    jobs = [(tx, ty) for tx in range(tx0, tx1 + 1) for ty in range(ty0, ty1 + 1)]

    def work(t):
        tx, ty = t
        return t, _tile("%s/%d/%d/%d" % (path, zoom, tx, ty))

    got = 0
    with ThreadPoolExecutor(4) as ex:
        for (tx, ty), im in ex.map(work, jobs):
            if im is not None:
                got += 1
                canvas.paste(im, ((tx - tx0) * 256, (ty1 - ty) * 256))
    # crop to the requested box
    gx0, gy1 = OX + tx0 * span, OY + (ty1 + 1) * span
    box = (int(round((minx - gx0) / r)), int(round((gy1 - maxy) / r)),
           int(round((maxx - gx0) / r)), int(round((gy1 - miny) / r)))
    canvas = canvas.crop(box)
    if out_res and abs(out_res - r) > 1e-9:
        canvas = canvas.resize((int(round((maxx - minx) / out_res)), int(round((maxy - miny) / out_res))),
                               Image.LANCZOS)
    return canvas, got, len(jobs)


if __name__ == "__main__":
    path, zoom, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
    bbox = tuple(float(v) for v in sys.argv[4:8])
    img, got, n = fetch_tms(path, bbox, zoom)
    img.save(out, quality=92)
    print(out, img.size, "tiles", got, "/", n)
