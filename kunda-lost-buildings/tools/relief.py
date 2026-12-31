"""Make an archaeology-style relief picture from the 1 m laser-scan ground model.

Blends three things so that low walls, foundations, ditches and embankments stand out:
  - slope (steeper = darker)
  - local relief (ground minus its own smoothed self; small bumps light, small hollows dark)
  - a soft multi-direction hillshade
Output is an 8-bit greyscale image on the same frame as the other map layers.

Usage: python3 relief.py LIDAR_DIR OUT.png [suffix]     suffix: _dtm_1m.tif (default) or _dem_1m_2017-2020.tif
"""
import os
import sys

import numpy as np
import rasterio
from PIL import Image
from scipy import ndimage as ndi

BBOX = (640500, 6595500, 646500, 6601700)


def load(lidar_dir, suffix):
    e0, n0, e1, n1 = BBOX
    W, H = e1 - e0, n1 - n0
    dtm = np.full((H, W), np.nan, np.float32)
    for sheet in ("64943", "74041", "64944", "74042"):
        p = os.path.join(lidar_dir, sheet + suffix)
        if not os.path.exists(p):
            continue
        with rasterio.open(p) as ds:
            b = ds.bounds
            x0, x1 = max(e0, int(b.left)), min(e1, int(b.right))
            y0, y1 = max(n0, int(b.bottom)), min(n1, int(b.top))
            if x0 >= x1 or y0 >= y1:
                continue
            a = ds.read(1)
            sub = a[int(b.top) - y1:int(b.top) - y0, x0 - int(b.left):x1 - int(b.left)].astype(np.float32)
            sub[sub == ds.nodata] = np.nan
            dtm[n1 - y1:n1 - y0, x0 - e0:x1 - e0] = sub
    return dtm


def relief(dtm):
    nan = ~np.isfinite(dtm)
    z = dtm.copy()
    z[nan] = np.nanmin(dtm)
    gy, gx = np.gradient(z)
    slope = np.degrees(np.arctan(np.hypot(gx, gy)))
    lrm = z - ndi.gaussian_filter(z, 6)
    # multi-direction hillshade
    hs = np.zeros_like(z)
    alt = np.radians(35)
    for az in (315, 45, 135, 225):
        a = np.radians(az)
        nx, ny = -gx, gy
        norm = np.sqrt(nx * nx + ny * ny + 1)
        hs += (np.cos(alt) * (nx * np.sin(a) + ny * np.cos(a)) + np.sin(alt)) / norm
    hs /= 4
    s = 1 - np.clip(slope / 35.0, 0, 1)            # flat = 1, steep = 0
    l = np.clip(0.5 + lrm / 1.2, 0, 1)             # +-0.6 m local relief
    h = np.clip((hs - 0.35) / 0.45, 0, 1)
    out = 0.45 * s + 0.35 * l + 0.20 * h
    out = np.clip((out - 0.25) / 0.6, 0, 1)
    out[nan] = 0.75
    return (out * 255).astype(np.uint8), lrm


if __name__ == "__main__":
    lidar_dir, outfile = sys.argv[1], sys.argv[2]
    suffix = sys.argv[3] if len(sys.argv) > 3 else "_dtm_1m.tif"
    dtm = load(lidar_dir, suffix)
    img, lrm = relief(dtm)
    Image.fromarray(img).save(outfile)
    print(outfile, img.shape, "coverage", float(np.isfinite(dtm).mean()))
