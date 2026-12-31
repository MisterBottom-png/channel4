import json, numpy as np
from shapely.geometry import shape, Polygon, Point
from shapely.strtree import STRtree
from shapely.ops import unary_union
et=json.load(open('vec/e_401_hoone_ka.json'))['features']
cur=[shape(f['geometry']) for f in et]
typ=[f['properties']['tyyp_tekst'] for f in et]
tree=STRtree(cur)
b78=json.load(open('work/c63_bld.json'))
lost=[];kept=0;ruin=0
for i,b in enumerate(b78):
    if len(b['poly'])<3: continue
    p=Polygon(b['poly'])
    if not p.is_valid: p=p.buffer(0)
    if p.is_empty: continue
    idx=tree.query(p.buffer(12))
    best=0; bt=None; dmin=1e9
    for j in idx:
        q=cur[j]
        inter=p.buffer(6).intersection(q).area
        frac=inter/max(1,min(p.area,q.area))
        if frac>best: best=frac; bt=typ[j]
        dmin=min(dmin,p.distance(q))
    b['match']=best; b['match_type']=bt; b['dmin']=dmin
    if best>=0.35:
        kept+=1
        if bt in('Vare','Vundament'): ruin+=1; b['state']='ruin'; lost.append(b)
        else: b['state']='standing'
    else:
        b['state']='gone'; lost.append(b)
print('1978 blobs',len(b78),'standing today',kept-ruin,'ruin/foundation today',ruin,'gone',sum(1 for b in lost if b['state']=='gone'))
json.dump(b78,open('work/c63_bld_matched.json','w'))
# cluster gone blobs spatially (within 60 m) for review windows
gone=[b for b in lost if b['state']=='gone']
import collections
pts=np.array([b['c'] for b in gone])
# simple grid clustering 200 m
cells=collections.Counter((int(x//200),int(y//200)) for x,y in pts)
print('cells with gone blobs',len(cells)); 
areas=sorted([b['area'] for b in gone]); print('area quantiles',[areas[int(len(areas)*q)] for q in (0.1,0.25,0.5,0.75,0.9)])
