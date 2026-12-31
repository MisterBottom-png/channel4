"""Fetch map images for the Kunda study area from the Estonian Land Board (Maa- ja Ruumiamet) WMS.

All coordinates are L-EST97 (EPSG:3301): x = easting, y = northing, metres.

Usage as a module:
    from wms import fetch
    img = fetch("ajalooline", "kk1940", (642000, 6597000, 644000, 6599000), res=1.0)
    img.save("kk1940.png")

Usage from the shell:
    python3 wms.py SERVICE LAYER MINX MINY MAXX MAXY RES OUTFILE
"""
import io
import sys
import time

import requests
from PIL import Image

Image.MAX_IMAGE_PIXELS = None

BASE = "https://kaart.maaamet.ee/wms/{service}"
UA = "Mozilla/5.0 (X11; Linux x86_64) history-map-research"
CHUNK = 2000  # pixels per request side


def _get(service, layer, bbox, w, h, fmt, tries=4):
    params = {
        "service": "WMS",
        "version": "1.1.1",
        "request": "GetMap",
        "layers": layer,
        "styles": "",
        "srs": "EPSG:3301",
        "bbox": ",".join(str(v) for v in bbox),
        "width": w,
        "height": h,
        "format": "image/" + fmt,
    }
    last = None
    for i in range(tries):
        try:
            r = requests.get(BASE.format(service=service), params=params,
                             headers={"User-Agent": UA}, timeout=120)
            if r.status_code == 200 and r.headers.get("content-type", "").startswith("image/"):
                return Image.open(io.BytesIO(r.content)).convert("RGB")
            last = "HTTP %s %s %s" % (r.status_code, r.headers.get("content-type"), r.text[:200])
        except Exception as e:  # network hiccup: retry
            last = repr(e)
        time.sleep(2 + 3 * i)
    raise RuntimeError("WMS failed for %s/%s %s: %s" % (service, layer, bbox, last))


def fetch(service, layer, bbox, res=1.0, fmt="png"):
    """Return a PIL image of `layer` covering bbox=(minx, miny, maxx, maxy) at `res` metres per pixel."""
    minx, miny, maxx, maxy = bbox
    W = int(round((maxx - minx) / res))
    H = int(round((maxy - miny) / res))
    out = Image.new("RGB", (W, H))
    for py in range(0, H, CHUNK):
        for px in range(0, W, CHUNK):
            w = min(CHUNK, W - px)
            h = min(CHUNK, H - py)
            bx0 = minx + px * res
            bx1 = bx0 + w * res
            by1 = maxy - py * res
            by0 = by1 - h * res
            tile = _get(service, layer, (bx0, by0, bx1, by1), w, h, fmt)
            out.paste(tile, (px, py))
    return out


if __name__ == "__main__":
    service, layer = sys.argv[1], sys.argv[2]
    bbox = tuple(float(v) for v in sys.argv[3:7])
    res = float(sys.argv[7])
    outfile = sys.argv[8]
    img = fetch(service, layer, bbox, res, fmt="png" if outfile.endswith(".png") else "jpeg")
    img.save(outfile, quality=90)
    print(outfile, img.size)
