"""Coordinate helpers: WGS84 (lat, lon) <-> Estonian national grid L-EST97 (EPSG:3301, easting, northing)."""
from pyproj import Transformer

_to_lest = Transformer.from_crs("EPSG:4326", "EPSG:3301", always_xy=True)
_to_wgs = Transformer.from_crs("EPSG:3301", "EPSG:4326", always_xy=True)


def to_lest(lat, lon):
    e, n = _to_lest.transform(lon, lat)
    return e, n


def to_wgs(e, n):
    lon, lat = _to_wgs.transform(e, n)
    return lat, lon


if __name__ == "__main__":
    import sys
    a, b = float(sys.argv[1]), float(sys.argv[2])
    print(to_lest(a, b) if a < 1000 else to_wgs(a, b))
