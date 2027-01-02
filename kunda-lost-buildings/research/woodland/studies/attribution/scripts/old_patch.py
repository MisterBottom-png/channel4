"""Проверка двух различий, замеченных ПОСЛЕ просмотра. Заданные здесь окна не независимы от 2014 г.
Остальные съёмки служат проверкой воспроизводимости. Возвращаемся к исходным отметкам земли."""
from old_profile import *
from scipy.spatial import ConvexHull
cent={'N4':np.array([-2.,1.]),'C':np.array([-4.,-.8]),'A':np.array([.0,.0]),'N7':np.array([.0,.0])}
def robust(a,base,key,year):
    f,c,angle,b=base
    mask=np.isin(a[:,3],[2,8])
    x=a[:,:2]
    near=np.linalg.norm(x,axis=1)
    fit=along(f,*x.T)
    calibration=mask&(near>=9)&(near<=13)
    if calibration.sum()<9:return
    opts=np.arange(-6,7)
    grid=np.stack(np.meshgrid(opts,opts),-1).reshape(-1,2)
    offsets=.10*grid[np.sum(grid*grid,axis=1)<=36]
    local=np.linalg.norm(x-cent[key],axis=1)
    fixed=(local<=2.)&mask
    fixed2=fixed&(a[:,3]==2)
    X=x[None,:,:]+offsets[:,None,:]
    dep=along(f,*np.moveaxis(X,-1,0))
    h=residual(a,b)
    dz=np.median(h[calibration][None,:]-dep[:,calibration],axis=1)
    calc=h[None,:]-dz[:,None]
    err=np.median(abs(calc[:,calibration]-dep[:,calibration]),axis=1)
    diff0=calc-dep
    for v in [fixed,fixed2]:
        if not v.any():continue
        for radius in [.0,.2,.4,.6]:
            use=np.linalg.norm(offsets,axis=1)<=radius+.0001
            q=np.median(diff0[:,v],axis=1)
            picked=np.argmin(np.where(use,err,1e9))
            subset=use&(err<err[picked]+.010)
            yield dict(id=key,series=year,classes='2 и 8' if v is fixed else '2',n=v.sum(),radius=radius,
                       mad=err[picked],dx=offsets[picked,0],dy=offsets[picked,1],low=q[use].min(),high=q[use].max(),
                       low_good=min(q[subset]),high_good=max(q[subset]),fit=q[picked])
def patches(a,base,k,t,fixed_rows):
    f,c,angle,b=base
    for typ,x,h,z,dx,dz in calibrated(k,a,base):
        local=x-cent[k]
        rr=np.linalg.norm(local,axis=1)
        for radius in [1.5,2.,2.5]:
            use=rr<=radius
            for typ2,extra in [('2 и 8',np.isin(a[:,3],[2,8])),('2',a[:,3]==2),('последние',a[:,5]==a[:,6])]:
                ok=use&extra
                if not ok.any():continue
                l=local[ok]
                area=ConvexHull(l).volume if len(l)>=3 and np.linalg.matrix_rank(l[1:]-l[0])==2 else 0
                sh=h[ok]-z[ok]
                if radius==2. and typ2=='2 и 8'and typ=='со сдвигом':
                    for r in np.flatnonzero(ok):
                        fixed_rows.append([k,t,*a[r,:3],int(a[r,3]),int(a[r,4]),int(a[r,5]),int(a[r,6]),*x[r],h[r],z[r],h[r]-z[r]])
                yield dict(id=k,series=t,adjust=typ,classes=typ2,radius=radius,n=ok.sum(),span=width(l[:,0]),
                        hull_m2=area,old10=quant(h[ok],.10),old=quant(h[ok],.50),new=quant(z[ok],.50),
                        d10=quant(sh,.10),d50=quant(sh,.5),d90=quant(sh,.90),low=np.sum(sh<=-.20),high=np.sum(sh>=.20))
def main():
    rows=[];sens=[];raw=[]
    for s in clusters:
        bases={k:define(k)for k in cent if sheet(k)==s}
        for t in dates[:7]+[dates[10]]:
            pts=series(s,t);tree=cKDTree(pts[:,:2])
            for k,base in bases.items():
                a=pts[tree.query_ball_point(xy[k],15.1)].copy()
                a[:,:2]-=xy[k]
                rows.extend(patches(a,base,k,t,raw))
                sens.extend(robust(a,base,k,t))
    out('direction-patches.csv',rows)
    out('direction-sensitive.csv',sens)
    out('direction-preserved.csv',raw,'id series relE relN Z cl swath echo pulses x y old new delta',nd=5)
if __name__=='__main__':main()
