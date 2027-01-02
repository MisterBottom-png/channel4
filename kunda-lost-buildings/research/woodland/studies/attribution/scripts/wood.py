"""Привязка по прежним опорным точкам, независимые проверки, лесные и кадастровые участки.
1921 и 1931: опоры из рабочих таблиц построения рисунка investigation/figures/Kunda-forest-plans.jpg.
Сначала общая локальная система E−640000, 6598800−N. Масштаб с поворотом и переносом.
"""
from oj import *
from PIL import Image,ImageDraw
from shapely.geometry import LineString,Polygon
import requests,sys
dir0=W/'land'
dir0.mkdir(exist_ok=True,parents=True)
base0=np.array([640000,6598800])
def rel(p):return (np.array(p)-base0)*[1,-1]
def abs0(p):return np.array(p)*[1,-1]+base0
def fit(x):
    a,b,u,v=np.array(x).T;o=np.ones_like(a);z=np.zeros_like(a)
    params=np.linalg.lstsq(np.vstack([np.c_[a,-b,o,z],np.c_[b,a,z,o]]),np.r_[u,v],rcond=None)[0]
    h,k,i,j=params
    return np.array([[h,k,0],[-k,h,0],[i,j,1.]])
def apply(x,m):return np.asarray(x)@m[:2,:2]+m[2,:2]
def inv(m):return np.linalg.inv(m)
co={1858:np.array([[float(r['column']),float(r['row']),*rel([float(r['modern_E']),float(r['modern_N'])])]for r in read(I/'data/estate-fit.csv')]),
1921:np.array([[1136,1302,381,619],[1474,1261,675,680],[1972,1309,1070,860],[1966,1598,984.7,1105.3],[1782,1681,807.6,1123.6],[1427,1214,638,603]]),
1931:np.array([[1965,1923,1075,857],[1867,2217,984.7,1105.3],[1690,2254,822.3,1122.8],[1656,2235,807.6,1123.6],[1566,2117,726.2,1016.2],[1511,2017,682.1,932.8],[1467,1970,628.5,854.4],[1419,1842,604.4,780.2],[1340,1760,539.4,710.1],[1199,1714,414.9,665.6],[1086,1656,384.0,623.8],[1469,1729,675,680],[1459,1647,638,603],[1670,1519,788,508.]])}
use={1858:[0,1,2,3,5,6,8],1921:[0,1,2,3],1931:[1,4,5,7,8,9]}
src={1858:'estate58',1921:'wood21',1931:'w31'}
hs={y:fit(c[use[y]])for y,c in co.items()}
def reg(y,omit=None,more=False):
    ii=range(len(co[y])) if more else use[y]
    return fit(co[y][[j for j in ii if j!=omit]])
def loc(y):return abs0(apply(co[y][:,:2],hs[y]))
def outco():
    rows=[]
    for y,c in co.items():
        e=loc(y)-abs0(c[:,2:])
        print(y,np.linalg.norm(hs[y][0,:2]),np.round(np.linalg.norm(e,axis=1),1))
        for i,((x,y0,u,v),q) in enumerate(zip(c,e)):
            loo=apply([x,y0],reg(y,i))-[u,v]
            rows.append([y,i,int(i in use[y]),x,y0,*abs0([u,v]),*q,np.linalg.norm(q),np.linalg.norm(loo)])
    out('wood-fit.csv',rows,'year number support x_px y_px E_m N_m dE_m dN_m dist_m held_out_m')
def diag():
    for k in xy:print(k,*[tuple(map(int,apply(rel(xy[k]),inv(hs[y])).round())) for y in co])
if __name__=='__main__':outco();diag()
