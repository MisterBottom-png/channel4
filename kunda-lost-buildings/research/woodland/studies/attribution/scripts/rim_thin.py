"""Проверка направления на 10 разреженных проходах по тем же лучам.
Соседний опыт: заменить высоту в каждой точке старого облака моделью 2019+2021,
при тех же координатах, без заполнения дыр высокоплотной съёмкой. Отдельно
требуем согласия по направлению, без выбора знака по результату старого облака.
"""
from rim import *
def sector(z,t,w=32):
    return int(np.where(diff(theta,t)<=w,z,np.inf).argmin())
def compare(k,st,pts,tmp,answer,c):
    b,s,n=plane(pts,dense=False)
    subset=np.max(np.abs(pts[:,:2]),axis=1)<14.4
    a=pts[subset]
    m=len(a)
    if n<9 or m<12:return []
    g=residual(a,b);model=along(tmp,*a[:,:2].T)
    # Общий центр фиксируется по дну 2 плотных съёмок.
    # Число лучей в 4 раза меньше при расчёте расстояний, затем интерполяция не используется для min.
    ori=np.arange(0,360,4)
    d=np.arange(0,8.51,.25)
    e,h=pos(ori[:,None],c,d[None,:],0.)
    dist,i=cKDTree(a[:,:2]).query(np.stack([e,h],-1),k=6)
    w=1/(.12**2+dist**2)
    def radial(q):
        y=(w*q[i]).sum(2)/w.sum(2)
        return ndi.gaussian_filter1d(y,1.15,axis=0,mode='wrap').max(1)
    p=radial(g);p0=radial(model)
    j=ori[p.argmin()];j0=ori[p0.argmin()]
    j1=np.argmin(diff(ori,answer))
    cov=dist[...,0][:,10:]
    p95=np.quantile(cov,.95)
    mid=np.median(cov)
    def stats(x):
        a,b=[np.min(x[diff(ori,t)<40])for t in (answer,answer+180)]
        return [np.median(x)-np.min(x),b-a]
    corr=np.corrcoef(p,p0)[0,1]if p.std()>.001 and p0.std()>.001 else np.nan
    # Предусловие различимости без использования высоты старых лучей:
    # не более заданной дыры в 95% точек, и алгоритм вообще мог вернуть то же направление.
    usable=p95<1.2 and diff(j0,answer)<=30 and stats(p0)[0]>=.15
    return [k,st,n,m,mid,p95,s,j,j0,answer,diff(j,j0),diff(j,answer),diff(j0,answer),*stats(p),*stats(p0),corr,int(usable),int(usable and diff(j,answer)<=30)]
def run0():
    prof={r['id']:float(r['angle']) for r in dt('rim-detail')if r['path']=='полоса'and r['year']=='2021'}
    records=[]
    inp={}
    for k in fullids:
        zz=[getgrid(k,y)['g']for y in years]
        inp[k]=[np.mean(zz,axis=0),prof[k],np.mean([centres(z)[-1]for z in zz],axis=0)]
    for st in dates:
        if st in ['2019_madal','2021_madal']:continue
        for s in clusters:
            p=points(cloud(s,st));tree=cKDTree(p[:,:2])
            for k in fullids:
                if sheet(k)!=s:continue
                a=localize(p,tree,allpoints[k])
                row=compare(k,st,a,*inp[k])
                if row:records.append(row)
        print(st,len(records),flush=True)
    out('rim-thin.csv',records,'id series ring_n n median_near p95_near ring_mad old_deg sampled_dense_deg wide21_deg to_sampled to_wide21 sample_to_wide21 relief disparity modern_relief modern_disparity corr usable matches')
    print(len(records))
if __name__=='__main__':run0()
