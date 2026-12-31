"""Find buildings that the laser scans saw in an earlier flight and no longer see in later ones.

Input: the per-year rasters from lidar_buildings.py. Output: GeoJSON-like list of polygons with the
years in which each building was seen, its height, and the first flight in which it was gone.

Usage: python3 lidar_lost.py RASTER_DIR ETAK_BUILDINGS.json OUT.json
"""
import json
import sys

import cv2
import numpy as np
from shapely.geometry import Polygon, shape
from shapely.strtree import STRtree

E0, E1, N0, N1 = 641000, 646000, 6596000, 6602000
YEARS = ["2012", "2014", "2018", "2022", "2024"]
CLOSE = {"2012": 5, "2014": 3, "2018": 3, "2022": 3, "2024": 3}


def main(rdir, etak_path, out_path):
    masks, heights, flown = {}, {}, {}
    for y in YEARS:
        d = np.load("%s/bld_%s.npz" % (rdir, y))
        cnt, hmax, top = d["cnt"], d["hmax"], d["top"]
        m = ((cnt > 0) & (hmax > 1.8)).astype(np.uint8)
        k = cv2.getStructuringElement(cv2.MORPH_RECT, (CLOSE[y], CLOSE[y]))
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, k)
        masks[y] = m
        heights[y] = hmax
        # which 1 km squares were flown that year: any non-ground return in the square
        f = np.zeros_like(m)
        for r in range(0, N1 - N0, 1000):
            for c in range(0, E1 - E0, 1000):
                if (top[r:r + 1000, c:c + 1000] > 0).mean() > 0.005:
                    f[r:r + 1000, c:c + 1000] = 1
        flown[y] = f
        print(y, "building area m2", int(m.sum()), "flown km2", int(f.sum() / 1e6))

    etak = json.load(open(etak_path))["features"]
    egeo = [shape(f["geometry"]) for f in etak]
    etyp = [f["properties"]["tyyp_tekst"] for f in etak]
    tree = STRtree(egeo)

    early = np.zeros_like(masks["2012"])
    for y in ("2012", "2014", "2018"):
        early |= masks[y]
    early = cv2.morphologyEx(early, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3)))
    n, lab, stats, cent = cv2.connectedComponentsWithStats(early, 8)
    out = []
    for i in range(1, n):
        x, y0, w, h, a = stats[i]
        if a < 25:
            continue
        sl = (slice(y0, y0 + h), slice(x, x + w))
        comp = lab[sl] == i
        cov, hts = {}, {}
        for y in YEARS:
            if flown[y][sl][comp].mean() < 0.9:
                cov[y] = None
                continue
            cov[y] = float(masks[y][sl][comp].mean())
            hh = heights[y][sl][comp]
            hts[y] = float(np.percentile(hh[hh > 0], 90)) if (hh > 0).any() else 0.0
        seen = [y for y in YEARS if cov[y] is not None and cov[y] >= 0.45]
        if not seen:
            continue
        last_seen = seen[-1]
        later = [y for y in YEARS if y > last_seen and cov[y] is not None]
        if not later or any(cov[y] > 0.12 for y in later):
            continue
        # polygon
        cm = comp.astype(np.uint8)
        cnts, _ = cv2.findContours(cm, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        c = max(cnts, key=cv2.contourArea)
        if cv2.contourArea(c) < 20:
            continue
        ap = cv2.approxPolyDP(c, 1.0, True)[:, 0, :]
        poly = [[float(E0 + x + px + 0.5), float(N1 - (y0 + py) - 0.5)] for px, py in ap]
        if len(poly) < 3:
            continue
        P = Polygon(poly).buffer(0)
        if P.is_empty:
            continue
        # compare with today's state map
        today = "none"
        for j in tree.query(P.buffer(3)):
            inter = P.intersection(egeo[j]).area
            if inter / max(1.0, min(P.area, egeo[j].area)) > 0.3:
                today = etyp[j]
                break
        out.append({
            "poly": poly, "area": float(P.area), "c": [float(P.centroid.x), float(P.centroid.y)],
            "cover": cov, "h90": hts, "last_seen": last_seen, "first_gone": later[0], "etak_today": today,
        })
    json.dump(out, open(out_path, "w"))
    print("candidates", len(out))
    import collections
    print(collections.Counter((o["last_seen"], o["first_gone"], o["etak_today"]) for o in out).most_common(40))


if __name__ == "__main__":
    main(*sys.argv[1:4])
