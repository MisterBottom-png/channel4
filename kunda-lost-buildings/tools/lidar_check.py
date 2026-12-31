"""Second pass over the laser-scan candidates from lidar_lost.py.

A real demolition leaves open ground: after the building is gone, the highest laser return over its
footprint is near the ground. A tree wrongly classed as a building keeps its height in later flights.
So for every candidate we measure, in each later flight, the share of the footprint where the highest
return is below 1.5 m, and the building height measured before.

Usage: python3 lidar_check.py RASTER_DIR CANDIDATES.json OUT.json
"""
import json
import sys

import cv2
import numpy as np

E0, E1, N0, N1 = 641000, 646000, 6596000, 6602000
YEARS = ["2012", "2014", "2018", "2022", "2024"]


def main(rdir, cand_path, out_path):
    tops = {y: np.load("%s/bld_%s.npz" % (rdir, y))["top"] for y in YEARS}
    cand = json.load(open(cand_path))
    out = []
    for c in cand:
        poly = np.array([[p[0] - E0, N1 - p[1]] for p in c["poly"]], np.float32)
        x0, y0 = np.floor(poly.min(0)).astype(int)
        x1, y1 = np.ceil(poly.max(0)).astype(int) + 1
        x0, y0 = max(0, x0), max(0, y0)
        x1, y1 = min(E1 - E0, x1), min(N1 - N0, y1)
        m = np.zeros((y1 - y0, x1 - x0), np.uint8)
        cv2.fillPoly(m, [np.round(poly - [x0, y0]).astype(np.int32)], 1)
        m = m.astype(bool)
        if m.sum() < 10:
            continue
        later = [y for y in YEARS if y > c["last_seen"] and c["cover"].get(y) is not None]
        open_share = {}
        for y in later:
            t = tops[y][y0:y1, x0:x1][m]
            open_share[y] = float((t < 1.5).mean())
        c["open_later"] = open_share
        c["open_min"] = min(open_share.values()) if open_share else None
        c["open_max"] = max(open_share.values()) if open_share else None
        # shape: how well a rotated rectangle fits
        rect = cv2.minAreaRect(poly)
        (w, h) = rect[1]
        c["rect"] = [float(max(w, h)), float(min(w, h))]
        c["rect_fill"] = float(m.sum() / max(1.0, w * h))
        out.append(c)
    json.dump(out, open(out_path, "w"))
    import collections
    def grade(c):
        if c["open_max"] is None:
            return "?"
        if c["open_max"] >= 0.7:
            return "open"
        if c["open_max"] >= 0.4:
            return "partly"
        return "covered"
    print(collections.Counter((c["last_seen"], c["first_gone"], c["etak_today"][:6], grade(c)) for c in out).most_common(60))
    print("open & no building today:", sum(1 for c in out if grade(c) == "open" and c["etak_today"] in ("none", "Vare", "Vundament")))


if __name__ == "__main__":
    main(*sys.argv[1:4])
