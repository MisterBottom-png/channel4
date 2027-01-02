"""Независимая высотная модель. Размеры для сравнения с историческими проектами и проверки дат."""
from points import *
from scipy.spatial import cKDTree
from scipy import ndimage as ndi
import cv2 as cv
cv.setNumThreads(1)
fix=['T12','T19','T21','T22','T29','T34','T51','T66','T67','T68']
ids=names+fix
step=.1
axis=np.arange(-145,146)*step
X,Y=np.meshgrid(axis,axis)
rad=np.hypot(X,Y)
def sheet(k):
    return '598640' if allpoints[k][1]>=6598000 else '597640'
def residual(a,b):
    return a[:,2]-a[:,:2]@b[:2]-b[2]
def plane(points,rin=9,rout=15,dense=True):
    # Равный вес метровых площадок на плотном облаке. Одна ближайшая к центру точка на ячейку.
    r=np.hypot(*points[:,:2].T)
    p=points[(r>=rin)&(r<=rout)]
    if dense:
        m=np.floor(p[:,:2])
        order=np.argsort(np.linalg.norm(p[:,:2]-m-.5,axis=1))
        k=np.unique(m[order],axis=0,return_index=True)[1]
        p=p[order[k]]
    if len(p)<9:return np.full(3,np.nan),np.nan,len(p)
    x,y,z=p.T
    U=np.c_[x,y,np.ones(len(x))]
    coefs=np.linalg.lstsq(U,z,rcond=None)[0]
    for _ in range(7):
        a=residual(p,coefs)
        scale=1.4826*np.median(np.abs(a-np.median(a)))
        w=np.minimum(1,max(.12,1.35*scale)/np.maximum(abs(a),.001))**.5
        coefs=np.linalg.lstsq(U*w[:,None],z*w,rcond=None)[0]
    return coefs,scale,len(p)
def field(z,b):
    return z-b[0]*X-b[1]*Y-b[2]
def localize(p,tree,center,extent=22):
    a=p[tree.query_ball_point(center,extent)]
    return a-np.r_[center,0]
def grid(a):
    dist,ix=cKDTree(a[:,:2]).query(np.c_[X.ravel(),Y.ravel()],k=8)
    w=1/(.045**2+dist**2)
    est=np.sum(w*a[ix,2],axis=1)/np.sum(w,axis=1)
    return est.reshape(X.shape),dist[:,0].reshape(X.shape)
def getgrid(k,y):
    with np.load(C/f'g{k}_{y}.npz')as z:return {v:z[v] for v in z.files}
def domain(g,level=.2,mask=None,bound=13):
    lab,n=ndi.label((g<-level)&(rad<=bound))
    if n==0:return np.zeros_like(g,bool)
    support=lab[(rad<2) if mask is None else mask]
    if not support.any():return np.zeros_like(g,bool)
    idx=np.bincount(support,minlength=n+1)[1:].argmax()+1
    return ndi.binary_fill_holes(lab==idx)
def box(m):
    if not m.any():return np.nan,np.nan,np.nan
    center,(w,h),b=cv.minAreaRect(np.c_[X[m],Y[m]].astype('f'))
    if w<h:w,h,b=h,w,b+90
    return w+step,h+step,(90-b)%180
def along(g,e,n,order=1):
    e,n=np.broadcast_arrays(e,n)
    return ndi.map_coordinates(g,[(n+14.5)/step,(e+14.5)/step],order=order,mode='constant',cval=np.nan)
def stats(a,g,b,dist,k,y,ri,sm,offset):
    m=domain(g)
    if not m.any():raise RuntimeError(k)
    d=-np.percentile(g[m],5)
    floor=domain(g,max(.10,d-.20),m)
    l,w,beta=box(m)
    l0,w0,_=box(floor)
    # Кольцо шириной 3 м от кромки, ограничено кругом 14 м. Не всякое превышение — насыпь.
    bank=(ndi.distance_transform_edt(~m)*step<=3)&(rad<14)&(~m)
    flood=m|bank
    area=m.sum()*step**2
    nega=np.maximum(-g,0)
    vol=nega[m].sum()*step**2
    vbank=np.maximum(g[bank],0).sum()*step**2
    # Рассчитываем долю действительно пологого дна, а не только ограничивающий прямоугольник.
    slope=np.hypot(*np.gradient(g,step))
    per_dist=ndi.distance_transform_edt(m)*step
    mid=np.array([X[m].mean(),Y[m].mean()])
    floorcenter=np.array([X[floor].mean(),Y[floor].mean()])
    # Ширина связного тела на половине глубины и приближённый медианный уклон стенок.
    half=domain(g,d*.5,m)
    lh,wh,_=box(half)
    wall=m&(g<-.25)&(g>-d+.15)
    return dict(id=k,year=y,ring=ri,smooth_m=sm,plane_offset_m=offset,nGround=int((np.hypot(*a[:,:2].T)<8).sum()),
        slopeE=b[0],slopeN=b[1],z0=b[2]+offset,depth=d,area=area,length=l,width=w,bearing=beta,
        bottomL=l0,bottomW=w0,halfL=lh,halfW=wh,floor=floor.sum()*step**2,
        flat20=(floor&(slope<.20)).sum()*step**2,below1=(m&(g<-1)).sum()*step**2,
        volume_cut=vol,bank3=vbank,wall_deg=np.degrees(np.arctan(np.median(slope[wall]))) if wall.any()else np.nan,
        to_nearest_p95=np.quantile(dist[m],.95),truncated=int(rad[m].max()>12.9),centreE=mid[0],centreN=mid[1],
        floorE=floorcenter[0],floorN=floorcenter[1])
def run():
    rows=[];main=[]
    for y in years:
        for s in clusters:
            p=points(cloud(s,str(y)+'_madal'),(2,));tree=cKDTree(p[:,:2])
            for k in ids:
                if sheet(k)!=s:continue
                a=localize(p,tree,allpoints[k])
                z,dist=grid(a)
                planes=[plane(a,i,j)[0]for i,j in [(9,15),(8,12),(11,17)]]
                for ix,sm,offset in [(0,.15,0),(1,.15,0),(2,.15,0),(0,.08,0),(0,.26,0),(0,.15,.1),(0,.15,-.1)]:
                    b=planes[ix]
                    g=ndi.gaussian_filter(field(z,b),sm/step)-offset
                    r=stats(a,g,b,dist,k,y,[9,8,11][ix],sm,offset)
                    rows.append(r)
                    if ix==0 and sm==.15 and offset==0:
                        np.savez(C/f'g{k}_{y}.npz',g=g,z=z,b=b,planes=planes,dist=dist)
                        main.append(r)
            del tree,p
            print('Обработан',s,y,flush=True)
    out('ground-check.csv',main)
    out('ground-all.csv',rows)
    fields=['depth','length','width','area','halfL','halfW','floor','flat20','below1','volume_cut','bank3','wall_deg']
    limits=[]
    for k in ids:
        v=[r for r in rows if r['id']==k]
        bounds={t+u:f([r[t]for r in v])for t in fields for u,f in [('_min',np.nanmin),('_max',np.nanmax)]}
        ref=[r for r in main if r['id']==k]
        if k in names:
            err={key+'_delta':max(abs(r[key]-base_morph(k,r['year'])[key+'_m'])for r in ref)for key in ['length','width','depth']}
        else:err={}
        limits.append(dict(id=k,**bounds,**err,truncated=sum(r['truncated'] for r in v)))
    out('ground-limits.csv',limits,nd=3)
    print('Проверка',len(rows),'сечений, ограничены сеткой',sum(r['truncated']for r in rows))
    for k in ['N','L','A–F','G']:
        sub=[r for r in main if group(r['id'])==k and r['year']==2021]
        print(k,'медианы',np.median([[r[t]for t in fields]for r in sub],axis=0).round(2))
    print('Глубже метра даже при смещении', [r['id']for r in limits if r['depth_min']>1])
if __name__=='__main__':run()
