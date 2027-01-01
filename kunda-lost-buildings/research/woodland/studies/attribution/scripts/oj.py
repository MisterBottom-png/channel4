"""Общие соглашения для Оякюла. Все расчёты геометрии в метрах L-EST97."""
import csv, json, os, hashlib
import numpy as np
from pathlib import Path
from pyproj import Transformer
from shapely.geometry import shape, Point
from collections import defaultdict
A=Path(__file__).resolve().parents[1]
B=Path(os.environ.get("OJ_BASE",A.parent.parent)).resolve()
I=B/'investigation'
D=B/'studies'
T=A/'tables'
F=A/'figures'
W=Path(os.environ.get('OJ_WORK',A/'work')).resolve()
C=W/'cache'
for d in (T,F,C):d.mkdir(parents=True,exist_ok=True)
SHA="2ae82f11d337d09e0f2b44b46ad67bc734eff92f"
N=['N'+str(i) for i in range(1,10)]
L=['L'+str(i) for i in range(1,10)]
S=list('ABCDEF')
names=N+L+S+['G']
years=(2019,2021)
toLL=Transformer.from_crs(3301,4326,always_xy=True)
toEN=Transformer.from_crs(4326,3301,always_xy=True)
def group(k):return k[0] if k[0] in 'NLGT' else 'A–F'
def read(p):
    with open(p,encoding='utf-8-sig',newline='')as f:return list(csv.DictReader(f))
def digest(path):
    with open(path,'rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
def getj(p):
    with open(p,encoding='utf-8-sig')as f:return json.load(f)
def savej(p,a):
    Path(p).write_text(json.dumps(a,ensure_ascii=False,allow_nan=False,indent=1)+'\n',encoding='utf-8')
def out(p,rows,header=None,nd=4):
    p=Path(p)
    if p.parent==Path('.'):p=T/p
    rows=list(rows)
    def val(v):
        if isinstance(v,(float,np.floating)):return round(float(v),nd) if np.isfinite(v) else ''
        if isinstance(v,(np.bool_,bool)):return int(v)
        return v
    with p.open('w',encoding='utf-8',newline='')as f:
        csvw=csv.writer(f,lineterminator='\n')
        if not header:header=list(dict.fromkeys(k for r in rows for k in r))
        if isinstance(header,str):header=header.split()
        csvw.writerow(header)
        for r in rows:
            vals=[r.get(k,'') for k in header]if isinstance(r,dict)else r
            assert len(vals)==len(header), (p,vals,header)
            csvw.writerow([val(v)for v in vals])
def xyz(r,a='east',b='north'):
    return np.array([float(r[a]),float(r[b])])
def load_centres():
    base=read(I/'data/centres.csv')
    slots=read(I/'data/slot-sites.csv')
    coords={r['id']:xyz(r,'easting','northing')for r in base}
    assert sorted(coords)==sorted(S+N+['G'])and len(base)==16
    for r in base:
        assert np.linalg.norm(coords[r['id']]-toEN.transform(float(r['longitude']),float(r['latitude'])))<.08
    for k in L:
        part=[r for r in slots if r['id']==k]
        assert sorted(int(r['year'])for r in part)==list(years)
        assert np.array_equal(*map(xyz,part))
        coords[k]=xyz(part[0])
    assert len(coords)==len(set(map(tuple,coords.values())))==25
    return {k:coords[k]for k in names}
xy=load_centres()
screen={r['id']:xyz(r)for r in read(I/'results/screen-centres.csv')}
allpoints=xy|{k:v for k,v in screen.items() if k.startswith('T')}
def data(filename):return read(I/'results'/(filename+'.csv'))
def dt(filename):return read(T/(filename+'.csv'))
def diff(a,b):
    return abs((np.asarray(a)-np.asarray(b)+180)%360-180)
def az(e,n):return np.degrees(np.arctan2(e,n))%360
def unit(theta):
    r=np.radians(theta)
    return np.array([np.sin(r),np.cos(r)])
def roads():
    return [(f['properties'],shape(f['geometry']))for f in getj(I/'data/paths.geojson')['features']]
def soil():
    return [(f['properties'],shape(f['geometry']))for f in getj(I/'data/soil-units.geojson')['features']]
def road_at(p,network):
    d,i=min((path.distance(Point(p)),j)for j,(_,path)in enumerate(network))
    a,g=network[i]
    p0=np.asarray(g.interpolate(g.project(Point(p))).coords[0])
    return a,g,d,az(*(p0-p)),p0
def base_morph(k,y):
    sec=next(r for r in data('slot-banks' if k in L else 'sections') if r['id']==k and r['year']==str(y) and r.get('threshold','0.2')=='0.2')
    b=sec if k in L else next((r for r in data('bank-main')if r['year']==str(y) and r['id']==k),{})
    x=[float(sec[c])for c in (['length','width','area'] if k in L else ['cut_L','cut_W','cut_area'])+['depth','bottom_L','bottom_W','bottom_area','low_flat_area','axis']]
    return dict(zip('length_m width_m area_m2 depth_m bottom_l_m bottom_w_m bottom_m2 flat_m2 axis_deg'.split(),x))|dict(low_deg=float(b.get('azimuth','nan')),raw_deg=float(b.get('azimuth_raw',b.get('raw','nan'))))
def inventory():
    rds=roads()
    soils=soil()
    idx=[]
    for k,p in allpoints.items():
        d0,i=min((np.linalg.norm(p-q),j)for j,q in xy.items()if j!=k)
        d1,h=min((np.linalg.norm(p-q),j)for j,q in allpoints.items()if j!=k)
        lon,lat=toLL.transform(*p)
        a,g,d,theta,pr=road_at(p,rds)
        unit0=next(((r,geom)for r,geom in soils if geom.covers(Point(p))),None)
        unit_name,edge=(unit0[0]['Siffer'],unit0[1].boundary.distance(Point(p)))if unit0 else ('',np.nan)
        idx.append(dict(id=k,set=group(k),main=k in xy,E_m=p[0],N_m=p[1],lon=round(lon,8),lat=round(lat,8),
                alias_screen=next('T'+q['index']for q in data('screen-centres')if q['id']==k),
                screen_offset_m=round(np.linalg.norm(screen[k]-p),3),nearest25=i,dist25_m=round(d0,3),
                nearest75=h,dist75_m=round(d1,3),ETAK=a['etak_id'],road_dist_m=round(d,2),road_deg=round(theta,2),
                soil=unit_name,edge_m=round(edge,2)))
    out('index75.csv',idx,nd=8)
    out('baseline.csv',[dict(id=k,year=y)|base_morph(k,y)for k in xy for y in years])
    print('25 основных, всего',len(idx),'кандидатов. Расстояния до ближайшей основной',
          min(r['dist25_m']for r in idx if r['main']),min(r['dist25_m']for r in idx if not r['main']))
    print('Широты и долготы',np.array([[v['lat'],v['lon']]for v in idx[:25]]).min(0),np.array([[v['lat'],v['lon']]for v in idx[:25]]).max(0))
    print('Повторные координаты из слотов',[(v['id'],v['alias_screen'])for v in idx if v['set']=='L'])
if __name__=='__main__':inventory()
