"""Два ракурса 16 мая 2014 г. Точки внутри 22 м от C не участвуют даже в отбраковке.
Независимые от опор повторы здесь проверяют только стабильность привязки."""
from oj import *
import cv2 as cv
from scipy.spatial import cKDTree
cv.setNumThreads(1)
root=W/'land'
def image(k):return cv.imread(str(root/('clear-'+k)),cv.IMREAD_COLOR|cv.IMREAD_IGNORE_ORIENTATION)
def make(z):
    mono=cv.cvtColor(z,cv.COLOR_BGR2GRAY)
    x=cv.createCLAHE(clipLimit=1.5,tileGridSize=(16,16)).apply(mono)
    det=cv.SIFT_create(nfeatures=24500,contrastThreshold=.024)
    kp,des=det.detectAndCompute(x,None)
    uv=np.float32([q.pt for q in kp])
    return uv,np.sqrt(des/np.maximum(np.sum(des,axis=1,keepdims=True),.001))
top=np.array([640575.,6598075.])
spot=xy['C']
other=cKDTree([p for k,p in allpoints.items()if k!='C'])
def proj(x,H):
    vals=x@H[:,:2].T+H[:,2]
    return vals[...,:2]/vals[...,2:]
def match(pts,ds,z,num):
    cv.setRNGSeed(552)
    xy2,d=make(z)
    matched=cv.FlannBasedMatcher(dict(algorithm=1,trees=5),dict(checks=90)).knnMatch(ds,d,k=2)
    mm=sorted([(j.distance/k.distance,j.queryIdx,j.trainIdx)for j,k in matched if j.distance<.80*k.distance])
    keys=set()
    pairs=[]
    for _,i,j in mm:
        if j in keys:continue
        keys.add(j)
        pairs.append((i,j))
    a,b=np.transpose(pairs)
    p=top+(pts[a]+.5)*[.4,-.4]-spot
    q=xy2[b].astype(float)
    r=np.linalg.norm(p,axis=1)
    clean=other.query(p+spot)[0]>11
    # Для местных контролей не считать углы на одном дереве независимыми.
    near=np.zeros(len(r),bool);far=near.copy()
    for i,(delta,ok)in enumerate(zip(r,clean)):
        if delta<12 or not ok:continue
        use=near if delta<65 else far
        if not use.any()or np.min(np.linalg.norm(p[use]-p[i],axis=1))>=2:
            use[i]=1
    H,inliers=cv.findHomography(p[far],q[far],cv.RANSAC,3.8,maxIters=30000,confidence=.9999)
    d=np.linalg.norm(proj(p,H)-q,axis=1)
    units=np.linalg.norm(proj(q,np.linalg.inv(H))-p,axis=1)
    # Отдельно привести все предложенные и согласованные пары, включая ложные опознания.
    ok=near&(d<6)
    count=int(len(np.flatnonzero(ok)))
    xf=far&(d<3.8)
    print(num,len(mm),far.sum(),xf.sum(),near.sum(),count,flush=True)
    stats=[]
    for sigma in [22,30,50,65,90,120]:
        t=(r>=sigma)&clean
        A,_=cv.findHomography(p[t],q[t],cv.RANSAC,3.8,maxIters=28000,confidence=.9999)
        stats.append([sigma,np.linalg.norm(proj(proj(np.zeros(2),A),np.linalg.inv(H)))])
    jac=proj(np.eye(2),H)-proj(np.zeros(2),H)
    scale=1/np.linalg.svd(jac,compute_uv=False)
    obs=proj(np.zeros(2),H)
    def pct(d,q):return np.percentile(d,q) if d.size else np.nan
    record=dict(frame=num,n_ties=xf.sum(),held=near.sum(),near_ok=ok.sum(),held_med_all=pct(units[near],50),
                held_med=pct(units[ok],50),held90_m=pct(units[ok],90),held_max_m=pct(units[ok],100),
                stable_m=max([v[-1] for v in stats]),px_min_m=scale.min(),px_max_m=scale.max(),x=obs[0],y=obs[1])
    ties=[]
    for i in np.flatnonzero(near|xf):
        ties.append([num,*p[i],*q[i],r[i],d[i],units[i],int(near[i]),int(ok[i])])
    print(record,flush=True)
    return record,H,ties,[[num,*r]for r in stats]
def run():
    pts,ds=make(image('wide.png'))
    # В таблицу занесены реальные поля и дата ответа API. Точка обзора из карточки для подгонки не используется.
    src=(root/'clear-photos.json').read_text()
    meta={int(f['properties']['id']):f['properties']for f in json.loads(src[src.find('{'):])['features']}
    records=[];rows=[];ties=[];sh=[]
    for num in (144061,144335):
        r,H,q,s=match(pts,ds,image(f'd{num}.jpg'),num)
        records.append(dict(date=meta[num]['date'],file=meta[num]['file'],**r))
        ties.extend(q);sh.extend(s)
        rows.append([num,*H.ravel()])
    out('direction-oblique.csv',records)
    out('direction-transforms.csv',rows,'frame h11 h12 h13 h21 h22 h23 h31 h32 h33',nd=12)
    out('direction-ties.csv',ties,'frame de_m dn_m col row r_m resid_px resid_m held accepted')
    out('direction-local.csv',sh,'frame r_m shift_m')
if __name__=='__main__':run()
