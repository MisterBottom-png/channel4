"""Reproject the 16 centres onto the digitised M1765 roll 306 flight-index pages.
A model interpolates only the four corners. This does not imply a surviving photo.
"""
import csv
from pathlib import Path
import numpy as np
from pyproj import Transformer
from shapely.geometry import Polygon, Point

ROOT = Path(__file__).resolve().parents[1]
with (ROOT / 'data/centres.csv').open() as f:
    pitall = {r['id']: (float(r['easting']), float(r['northing'])) for r in csv.DictReader(f)}

# Measured NW, NE, SW and SE graticule corners in each full frame.
tf=Transformer.from_crs(3301,4326,always_xy=True)
mat={88:[(1440,1123),(2706,1112),(1442,3641),(2750,3627)],96:[(1448,1139),(2712,1129),(1448,3637),(2745,3625)],93:[(1444,1129),(2717,1122),(1446,3634),(2750,3625)],110:[(1444,1136),(2711,1128),(1442,3638),(2738,3630)]}
def plots(i,c=None):
 if c is None:c=mat[i]
 def xy(x,y):
  u=x-26;v=60-y
  return np.array([(1-u)*(1-v),u*(1-v),(1-u)*v,u*v])@c
 return np.array([xy(*tf.transform(*q)) for q in pitall.values()])
mat[94]=[(1442,1140),(2708,1133),(1443,3643),(2742,3635)]
# x=column y=row of file (NOT number captured on microfilm border)
frames={
(88,109):[(2034,2238),(2228,2310),(2158,2504),(1964,2437)],
(93,120):[(2076,2376),(2145,2397),(2122,2464),(2055,2443)],
(94,71):[(1689,2619),(1996,2584),(2055,2794),(1752,2900)],
(94,75):[(2161,2073),(2305,2238),(2143,2379),(1997,2217)],
(96,57):[(2032,2302),(2205,2401),(2113,2572),(1936,2476)],
(110,176):[(2035,2271),(2058,2280),(2038,2373),(1971,2350)],
(110,182):[(2102,2335),(2128,2347),(2115,2430),(2053.5,2405)]}
def hypoth(i,j,mode=0,s=1.):
 a,b=(71,75) if i==94 else (176,182)
 K,L=(np.array(frames[i,x]) for x in (a,b))
 u=(j-a)/(b-a)
 def cent(p):
  return p.mean(0) if mode in [0,2,3] else np.array(Polygon(p).centroid.coords[0])
 km=cent(K);lm=cent(L);p=(1-u)*km+u*lm
 if mode==2:range1=K-km
 elif mode==3:range1=L-lm
 else:range1=(1-u)*(K-km)+u*(L-lm)
 return range1*s+p
def distinfo(i,c):
 P=Polygon(c)
 return np.array([P.boundary.distance(Point(xy))*(1 if P.covers(Point(xy)) else -1) for xy in plots(i)])

def run():
    with (ROOT / 'results/aerial-plots.csv').open('w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['M1765_roll306','exposure','footprint','pit','column','row','edge_clearance_px_positive_inside'])
        for i, ids in {88:[109], 93:[120], 94:range(71,76), 96:[57], 110:range(176,183)}.items():
            for n in ids:
                corners = frames.get((i,n))
                dist = distinfo(i, corners if corners else hypoth(i,n))
                for label, (x, y), gap in zip(pitall, plots(i), dist):
                    writer.writerow([i,n,'printed' if corners else 'model',label,round(x,2),round(y,2),round(gap,2)])
    assert (ROOT/'results/aerial-plots.csv').read_bytes() == (ROOT/'data/aerial-plots.csv').read_bytes()

if __name__ == '__main__':
    run()
