"""Rasterise building points (class 6) and heights from the Land Board LiDAR point clouds, per flight year.

For every 1 km square and year it writes, on a 1 m grid:
  cnt   number of building-class points per cell
  hmax  highest building-class point above the ground model (m)
  top   highest non-ground point above the ground model (m), all classes (trees, buildings, masts)
Output: one .npz per year covering the whole study area.

Usage: python3 lidar_buildings.py LIDAR_DIR OUT_DIR
"""
import glob
import os
import sys

import laspy
import numpy as np
import rasterio

E0, E1, N0, N1 = 641000, 646000, 6596000, 6602000  # study grid (1 m cells)
W, H = E1 - E0, N1 - N0
YEARS = {"2009": "2009_tava", "2012": "2012_tava", "2014": "2014_madal", "2018": "2018_tava",
         "2022": "2022_tava", "2024": "2024_mets"}


def load_dtm(lidar_dir):
    dtm = np.full((H, W), np.nan, np.float32)
    for sheet in ("64943", "74041", "64944", "74042"):
        p = os.path.join(lidar_dir, sheet + "_dtm_1m.tif")
        if not os.path.exists(p):
            continue
        with rasterio.open(p) as ds:
            b = ds.bounds
            x0, x1 = max(E0, int(b.left)), min(E1, int(b.right))
            y0, y1 = max(N0, int(b.bottom)), min(N1, int(b.top))
            if x0 >= x1 or y0 >= y1:
                continue
            a = ds.read(1)
            sub = a[int(b.top) - y1:int(b.top) - y0, x0 - int(b.left):x1 - int(b.left)]
            sub = np.where(sub == ds.nodata, np.nan, sub)
            dtm[N1 - y1:N1 - y0, x0 - E0:x1 - E0] = sub
    return dtm


def main(lidar_dir, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    dtm = load_dtm(lidar_dir)
    np.save(os.path.join(out_dir, "dtm.npy"), dtm)
    print("dtm coverage", float(np.isfinite(dtm).mean()))
    for year, tag in YEARS.items():
        cnt = np.zeros((H, W), np.uint16)
        hmax = np.zeros((H, W), np.float32)
        top = np.zeros((H, W), np.float32)
        files = sorted(glob.glob(os.path.join(lidar_dir, "*_%s.laz" % tag)))
        for f in files:
            las = laspy.read(f)
            x = np.asarray(las.x)
            y = np.asarray(las.y)
            z = np.asarray(las.z)
            c = np.asarray(las.classification)
            col = (x - E0).astype(np.int32)
            row = (N1 - y).astype(np.int32)
            ok = (col >= 0) & (col < W) & (row >= 0) & (row < H)
            col, row, z, c = col[ok], row[ok], z[ok], c[ok]
            g = dtm[row, col]
            h = z - g
            good = np.isfinite(h)
            # all non-ground, non-noise points
            m = good & (c != 2) & (c != 7) & (c != 18) & (c != 9) & (h > 0.5) & (h < 150)
            np.maximum.at(top, (row[m], col[m]), h[m].astype(np.float32))
            m6 = good & (c == 6)
            np.add.at(cnt, (row[m6], col[m6]), 1)
            np.maximum.at(hmax, (row[m6], col[m6]), h[m6].astype(np.float32))
        np.savez_compressed(os.path.join(out_dir, "bld_%s.npz" % year), cnt=cnt, hmax=hmax, top=top)
        print(year, "files", len(files), "building cells", int((cnt > 0).sum()), flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
