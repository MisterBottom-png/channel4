"""Чувствительность к горизонтальному сдвигу. Подгонка по окружению без самой ямы."""
from area_time import *
def try_site(f,g,m,a,k,t):
    c=known[k]
    r=np.linalg.norm(a[:,:2]-c,axis=1)
    tb=a[r<13].copy()
    r=r[r<13]
    h=dr(f,g,tb)
    z=surface(m,tb[:,:2],'g')
    valid=np.isfinite(z)&np.isfinite(h)
    near=(r>=5)&(r<=12)&valid&(tb[:,4]==2)
    inner=(r<2.1)&(z<-.22)&(tb[:,3]==1)&valid&(h<.9)
    fav=np.arange(-6,7)
    offs=np.stack(np.meshgrid(fav,fav),-1).reshape(-1,2)
    offs=offs[np.sum(offs**2,1)<=36]*.10
    p=tb[None,:,:2]+offs[:,None,:]
    delta=tb[:,2]-(surface(f,p)+surface(g,p))*.5
    dh=np.median(delta[:,near],axis=1)
    err=np.median(abs(delta[:,near]-dh[:,None]),axis=1)
    val=np.median(delta[:,inner],axis=1)-dh
    for d in [.1,.2,.3,.4,.5,.6]:
        ok=np.linalg.norm(offs,axis=1)<=d+.0001
        i=np.argmin(np.where(ok,err,1e9))
        yield dict(id=k,series=t,radius=d,points=inner.sum(),surround=near.sum(),
          med0=np.median(h[inner])-np.median(h[near]),fixed_min=val[ok].min(),fixed_max=val[ok].max(),
          E=offs[i,0],N=offs[i,1],error=err[i],delta=val[i],low=val[ok&(err<=err[i]+.010)].min())
def contour():
    # Следить за частями, которые касаются одного исходного контура.
    f0=known['стр.1037']
    rows=[]
    for y in years:
        f=pieces('S',y)
        x=f['e']-f0[0];y0=f['n']-f0[1]
        x1=x[abs(x)<=8];y1=y0[abs(y0)<=8];g=f['g'][np.ix_(abs(y0)<=8,abs(x)<=8)]
        labels,n=ndi.label(g<-.22)
        key=labels[(abs(y1)).argmin(),(abs(x1)).argmin()]
        if not key:
            sizes=np.bincount(labels.flatten())
            key=np.argmax(sizes[1:])+1
        mask=labels==key
        for d in [.22,.24,.26,.28,.30,.34,.40,.45,.50]:
            z1,n=ndi.label((g<-d)&mask)
            for i in range(1,n+1):
                iy,ix=np.where(z1==i)
                if len(ix)*ds**2<.35:continue
                _,(l,w),a=cv.minAreaRect(np.c_[ix,iy].astype('f'))
                rows.append(dict(year=y,level=d,part=i,E=x1[ix].mean(),N=y1[iy].mean(),
                   length=(max(l,w)+1)*ds,width=(min(w,l)+1)*ds,area=len(ix)*ds**2))
    out('area-1037.csv',rows)
if __name__=='__main__':
    f=smooth(area('S',2019));g=smooth(area('S',2021));m=pieces('S',2019)
    rows=[]
    for t in (dates[4],dates[6]):
        a=bare('597640',t)
        for k in ['стр.1036','стр.1024','стр.1037','стр.1043','A','F']:
            rows.extend(try_site(f,g,m,a,k,t))
    out('area-offsets.csv',rows)
    contour()
