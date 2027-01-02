"""Оставалась ли слабая сторона вала слабой до обнаруженной рубки?
Проверка на сырых отражениях фиксированного сектора, с переносом одних и тех же XY."""
from rim import *
from area_grid import pathpar
from scipy.spatial import cKDTree
def quant(a,q):
    return float(np.quantile(a,q))if len(a)else np.nan
def regtest(a,f,b):
    # Не использовать выемку и насыпь для выбора сдвига.
    m=np.hypot(*a[:,:2].T)
    include=(m>=9)&(m<=13)&(a[:,3]==2)
    if include.sum()<35:return np.zeros(2),np.nan
    aa=a[include]
    shifts=np.stack(np.meshgrid(np.arange(-4,5),np.arange(-4,5)),-1).reshape(-1,2)
    shifts=shifts[np.sum(shifts**2,axis=1)<=16]*.1
    x=aa[None,:,:2]+shifts[:,None,:]
    delta=residual(aa,b)[None,:]-along(f,*np.moveaxis(x,-1,0))
    err=np.median(abs(delta-np.median(delta,axis=1)[:,None]),axis=1)
    k=err.argmin()
    return shifts[k],err[k]
def compare(a,f,c,ref,b,k,y,t,case,move,doall):
    p=a[:,:2]+move
    z=residual(a,b)
    fit=along(f,*p.T)
    rad=np.linalg.norm(p-c,axis=1)
    theta=az(*(p-c).T)
    valid=np.isfinite(fit)&(rad>=2.0)&(rad<=8.5)
    keys={'узкий':ref,'юг':180}
    if not doall:keys={'узкий':ref}
    for typ,theta0 in keys.items():
        delta=diff(theta,theta0)
        for w in ([15,25]if doall else[15]):
            # фиксируем угол, исключаем обе области из расчёта плеч.
            low=valid&(delta<=w);rev=valid&(delta>=180-w)
            sides=valid&(delta>w+5)&(delta<180-w-5)
            sl=valid&(delta>w)&(delta<=w+33)
            n1,n2,n3=low.sum(),rev.sum(),sides.sum()
            record=dict(id=k,series=t,target=typ,angle=theta0,half=w,method=case,
                        dx=move[0],dy=move[1],low=n1,back=n2,side=n3,
                        ok=int(n1>=6 and n2>=6 and n3>=40),
                        low_mad=quant(abs(z[low]-fit[low]),.5),side_mad=quant(abs(z[sides]-fit[sides]),.5))
            for nm,d in [('old',z),('replay',fit)]:
                # Верхняя часть распределения высот внутри сектора, без интерполяции между точками.
                small=quant(d[low],.85)
                large=quant(d[rev],.85)
                side=quant(d[sides],.85)
                ear=quant(d[sl],.85)
                m1=quant(d[low],.5)
                record.update({nm+'_crest':small,nm+'_against':large-small,nm+'_lateral':side-small,
                               nm+'_near':ear-small,nm+'_median':quant(d[sides],.5)-m1})
            yield record
def run():
    rows=[];fit0=[]
    cover={(r['id'],r['series']):float(r['p90'])for r in dt('area-time')if r['p90']}
    for s in clusters:
        keys=[k for k in fullids if sheet(k)==s]
        ref={k:float(pathpar(k,2021)['angle'])for k in keys}
        grd={k:getgrid(k,2021)['g']for k in keys}
        c={k:centres(g)[2]for k,g in grd.items()}
        for t in (dates[3],dates[4],dates[6],dates[10]):
            g=cloud(s,t);tgt=np.isin(g['c'],[2,8])
            pts=np.c_[points(g),g['c'][tgt]]
            tree=cKDTree(pts[:,:2])
            for k in keys:
                data=pts[tree.query_ball_point(allpoints[k],15.1)].copy()
                data[:,:2]-=allpoints[k]
                for lab in ['все','только 2','сдвиг']:
                    a=data[data[:,3]==2]if lab=='только 2'else data
                    b,sigma,n=plane(a[:,:3],dense=False)
                    if n<12:continue
                    move,qual=regtest(a,grd[k],b)if lab=='сдвиг'else(np.zeros(2),np.nan)
                    for r in compare(a,grd[k],c[k],ref[k],b,k,2021,t,lab,move,lab=='все'):
                        rows.append(dict(**r,tree90=cover.get((k,t),np.nan),sigma=sigma,error=qual))
    out('direction-old.csv',rows)
if __name__=='__main__':run()
