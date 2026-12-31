import json, sys, numpy as np, cv2
sys.path.insert(0,'/home/user/channel4/kunda-lost-buildings/tools')
import relief
from shapely.geometry import Polygon, shape
from shapely.strtree import STRtree
S='/tmp/claude-0/s/683972018912/scratchpad/'
BB=relief.BBOX
dtm=relief.load(S+'lidar','_dtm_1m.tif')
z=dtm.copy(); z[~np.isfinite(z)]=np.nanmin(dtm)
gy,gx=np.gradient(z); slope=np.degrees(np.arctan(np.hypot(gx,gy)))
et=json.load(open(S+'vec/e_401_hoone_ka.json'))['features']
cur=[shape(f['geometry']) for f in et]; tree=STRtree(cur)
top09=np.load(S+'work/lidar/bld_2009.npz')
print(top09.files)
d=json.load(open(S+'work/c63_bld_matched.json'))
out=[]
for i,b in enumerate(d):
    if b.get('state')!='gone' or b['area']<110: continue
    pts=np.array(b['poly'],np.float32)
    (cx,cy),(w,h),ang=cv2.minAreaRect(pts)
    L,Wd=max(w,h),min(w,h)
    if Wd<7 or b['rect']<0.70 or b['sol']<0.85: continue
    p=Polygon(b['poly']).buffer(0)
    # slope under blob
    x0,y0,x1,y1=[int(v) for v in p.bounds]
    msk=np.zeros((y1-y0+2,x1-x0+2),np.uint8)
    cv2.fillPoly(msk,[np.array([[x-x0,(y1+1)-y] for x,y in b['poly']],np.int32)],1)
    r0=BB[3]-(y1+1); c0=x0-BB[0]
    sl=slope[r0:r0+msk.shape[0],c0:c0+msk.shape[1]]
    if sl.shape!=msk.shape: continue
    ms=float(np.median(sl[msk>0])) if msk.sum() else 99
    # displaced-neighbour test
    near=[cur[j] for j in tree.query(p.buffer(14)) if cur[j].distance(p)<12]
    na=sum(q.area for q in near)
    out.append({"i":i,"c":[round(cx),round(cy)],"area":round(b['area']),"L":round(L),"W":round(Wd),"rect":round(b['rect'],2),"slope":round(ms,1),"near_area":round(na),"poly":b['poly']})
print('pre',len(out))
keep=[o for o in out if o['slope']<9 and o['near_area']<0.4*o['area']]
print('keep',len(keep))
import collections
print(collections.Counter((o['c'][0]//1000,o['c'][1]//1000) for o in keep))
json.dump(keep,open(S+'work/g78_cand.json','w'))
