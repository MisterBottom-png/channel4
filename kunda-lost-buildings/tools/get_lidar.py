"""Download laser-scan (LiDAR) data for Kunda from the Estonian Land Board geoportal.

- 1 m ground models (DTM GeoTIFF) by 1:10 000 map sheet
- classified point clouds (LAZ) by 1:2000 map sheet (1 km squares), several flight years

Usage: python3 get_lidar.py OUTDIR
"""
import os
import re
import sys
import time

import requests

BASE = "https://geoportaal.maaruum.ee/index.php"
UA = "Mozilla/5.0 (X11; Linux x86_64) history-map-research"

# 1:10 000 sheets around Kunda (each 5 x 5 km)
DTM_SHEETS = ["64943", "74041", "64944", "74042"]
# 1 km squares: northing km 6596..6601, easting km 641..645
KM_N = range(596, 602)
KM_E = range(641, 646)
# flight years worth having (skip the very large low-altitude 2019/2021 files)
WANT = re.compile(r"_(2009_tava|2012_tava|2014_madal|2018_tava|2022_tava|2024_mets)\.laz$")


def listing(sheet, kind):
    r = requests.get(BASE, params={"lang_id": 1, "plugin_act": "otsing", "kaardiruut": sheet,
                                   "andmetyyp": kind, "page_id": 614},
                     headers={"User-Agent": UA}, timeout=90)
    return re.findall(r"[;&]f=([^&\"]+)", r.text.replace("&amp;", "&"))


def download(sheet, kind, fname, outdir):
    path = os.path.join(outdir, fname)
    if os.path.exists(path) and os.path.getsize(path) > 1000:
        return "have"
    for attempt in range(4):
        try:
            with requests.get(BASE, params={"lang_id": 1, "plugin_act": "otsing", "kaardiruut": sheet,
                                            "andmetyyp": kind, "dl": 1, "f": fname, "page_id": 614},
                              headers={"User-Agent": UA}, timeout=900, stream=True) as r:
                r.raise_for_status()
                with open(path + ".part", "wb") as f:
                    for chunk in r.iter_content(1 << 20):
                        f.write(chunk)
            os.replace(path + ".part", path)
            return "ok %d" % os.path.getsize(path)
        except Exception as e:  # retry on network errors
            err = repr(e)
            time.sleep(5 + 10 * attempt)
    return "FAILED " + err


def main(outdir):
    os.makedirs(outdir, exist_ok=True)
    for s in DTM_SHEETS:
        for f in listing(s, "dem_1m_geotiff"):
            print(s, f, download(s, "dem_1m_geotiff", f, outdir), flush=True)
    for n in KM_N:
        for e in KM_E:
            s = "%d%d" % (n, e)
            files = sorted(set(listing(s, "lidar_laz_tava")))
            for f in files:
                if WANT.search(f):
                    print(s, f, download(s, "lidar_laz_tava", f, outdir), flush=True)


if __name__ == "__main__":
    main(sys.argv[1])
