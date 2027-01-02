"""Независимый поиск длинных углублений на фиксированных площадках. Проверка на известных линиях выполняется позже."""
from linked_ground import *
from scipy.spatial.distance import pdist,cdist
from concurrent.futures import ProcessPoolExecutor
from itertools import product
from functools import lru_cache

def prep(z):
    h=ndi.gaussian_filter(z,.65)
    a=ndi.gaussian_filter(h,16)
    for _ in range(2):
        a=ndi.gaussian_filter(a+np.clip(h-a,-.18,.18),16)
    g=h-a
    # Для каждого пикселя существует поперечник 3–7 м, где обе стороны повышаются.
    # Более высокий из двух бортов сам по себе не даёт положительного результата.
    def strong(x):
        both=np.zeros_like(x)
        for i,j in [(0,4),(1,4),(2,3),(3,3),(3,2),(4,1),(4,0),(4,-1),(3,-2),(3,-3),(2,-3),(1,-4)]:
            p=[(round(i*r),round(j*r))for r in [.75,1,1.25,1.50]]
            def side(k):
                return np.maximum.reduce([np.roll(x,(di*k,dj*k),axis=(0,1))for di,dj in p])
            both=np.maximum(both,np.minimum(side(1),side(-1))-x)
        return both
    return g,strong(g),strong(h)
lims=[.1,.15,.20,.25,.30,.40]
c0=np.arange(-2*wr,2*wr+1)/2.
@lru_cache(maxsize=3)
def roaddist(k):
    rd=np.zeros([len(c0)]*2,'B')
    for pr,r in roads():
        if r.distance(Point(locations[k]))>wr*1.6:continue
        cv.polylines(rd,[np.rint((np.array(r.coords)-locations[k]+wr)*2).astype('i')],False,1,1)
    return ndi.distance_transform_edt(rd==0)*.5
def components(mask,dep,center,dm=None,only=False):
    n,lab,sta,cent=cv.connectedComponentsWithStats(mask.astype('B'),connectivity=8)
    d=[]
    for j in np.flatnonzero(sta[:,4]>10):
        x,y,w,h,t=map(int,sta[j])
        if j==0 or max(w,h)<7:continue
        sl=np.s_[y:y+h,x:x+w]
        m=lab[sl]==j
        ii,jj=m.nonzero()
        pts=np.c_[jj,ii]
        hull=cv.convexHull(pts.astype('i'))
        per=cv.arcLength(hull,True)
        e=.5*(1+pdist(hull[:,0,:]).max())
        if e<4:continue
        v=dep[sl][m]
        a=c0[jj+x]+center[0];b=c0[ii+y]+center[1]
        q=int(np.argmax(v))
        obj=dict(pix=j,span=e,area=.25*t,mean_width=.25*t/e,deep=v.max(),mid=np.median(v),x_peak=a[q],y_peak=b[q],e0=min(a),e1=max(a),n0=min(b),n1=max(b),cx=a.mean(),cy=b.mean(),
            road=float(np.mean(dm[sl][m]<=5))if dm is not None else -1,edge=int(min(x,y,lab.shape[1]-x-w,lab.shape[0]-y-h)<1))
        d.append(obj)
    return sorted(d,key=lambda x:-x['span']),lab
def output(row,vals,ex,kx,cam,year,goal,s):
    crop=(slice(48,-48),)*2
    g,bank,nat=(t[crop]for t in vals)
    dm=roaddist(kx) if kx in ('N','Ю')else None
    for lim in lims:
        for fl in ('с бортами','всё','в разрывах','исходные высоты','вне дорог'):
            if fl=='вне дорог' and dm is None:continue
            if goal and (fl not in ('с бортами','всё') or lim not in (.15,.2,.3)):continue
            m=g<=-lim
            if fl!='всё':m&=(nat if fl=='исходные высоты'else bank)>=lim
            if fl=='в разрывах':m=cv.morphologyEx(m.astype('B'),cv.MORPH_CLOSE,cv.getStructuringElement(cv.MORPH_ELLIPSE,(5,5)))>0
            if fl=='вне дорог':m&=dm>5
            res,_=components(m,-g,locations[kx],dm)
            info=dict(site=kx,year=year,target=goal,sample=s,rule=fl,depth=lim)
            if goal==0:
                ex.extend([dict(**info,**v)for v in res if v['span']>=10])
            row.append(dict(**info,longest=res[0]['span']if res else 0,
                **{f'num{l}':sum(v['span']>=l for v in res)for l in [8,12,16,20,30,50,100]},
                **{f'area{l}':sum(v['area']for v in res if v['span']>=l)for l in [12,20,30,50]}))
def grid(k,y):
    fp=C/f'series3-{k}-{y}.npz'
    if not fp.is_file():
        z,near=cutgrid(k,y)
        if near.max()>8:raise ValueError((k,y,"выход за пределы покрытия или большой пропуск"))
        g,bank,nat=prep(z)
        np.savez(fp,z=z,g=g,bank=bank,nat=nat,near=near)
    return dict(np.load(fp))
def task(a):
    k,y,goal,s=a
    if not goal:
        u=grid(k,y)
        vals=[u['g'],u['bank'],u['nat']]
    else:vals=prep(cutgrid(k,y,goal,s)[0])
    rows=[];ex=[]
    output(rows,vals,ex,k,None,y,goal,s)
    return rows,ex
def main():
    ts=[(k,y,0,0)for k in locations for y in (years if k in ('N','Ю')else [2011])]
    vs=[(k,y,.48,s)for k,y,s in product(['N','Ю'],years,range(1,11))]
    with ProcessPoolExecutor(3)as workers:
        for sub,fn in [(ts,'net-run'),(vs,'net-thin')]:
            rows=[];ex=[]
            for a,(r,e)in zip(sub,workers.map(task,sub)):
                rows.extend(r);ex.extend(e)
                if not a[2]:print(a,len(e),flush=True)
            out(fn+'.csv',rows)
            if ex:out('net-long.csv',ex)
if __name__=='__main__':main()
