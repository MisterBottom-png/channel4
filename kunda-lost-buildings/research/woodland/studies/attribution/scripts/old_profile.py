"""Провал в валу или след вырубки? Последние возвраты в фиксированных полосах.
Сверка с современным профилем при неизменных координатах. Разные маски для контроля."""
from old_rims import *
from scipy.spatial.distance import pdist
focus=N+L+S
def series(s,t):
    v=cloud(s,t)
    if int(v['hcount'])>=1e7:raise ValueError(t)
    return np.c_[v['x'].astype(float)+float(v['x0']),v['y'].astype(float)+float(v['y0']),
                 v['z'],v['c'],v['p'],v['rn'],v['nr'],v['t']]
def define(k):
    f=getgrid(k,2021)
    g=f['g']
    c=centres(g)[2]
    base=float(pathpar(k,2021)['angle'])
    return g,c,base,f['b']
def calibrated(k,a,base):
    f,c,angle,b=base
    ground=a[np.isin(a[:,3],[2,8])]
    bb,sig,n=plane(ground[:,:3],dense=False)
    if n<12:return
    off,err=regtest(ground,f,bb)
    x=a[:,:2]
    for typ,dx in [('без',off*0.),('со сдвигом',off)]:
        zz=along(f,*(x+dx).T)
        near=np.hypot(*x.T)
        ring=(near>9)&(near<13)&np.isin(a[:,3],[2,8])
        if ring.sum()<9:continue
        # Используется один современный уклон и местная медиана вертикальной поправки.
        sh=np.median(residual(a[ring],b)-zz[ring])
        h=residual(a,b)-sh
        yield typ,x+dx,h,zz,dx,sh
def width(q):
    return float(np.ptp(q))if len(q)else np.nan
def main():
    prof=[];rpts=[];shifts=[];multi=[]
    for s in clusters:
        bases={k:define(k)for k in focus if s==sheet(k)}
        for t in dates[:7]+[dates[10]]:
            pts=series(s,t);tree=cKDTree(pts[:,:2])
            for k,base in bases.items():
                f,c,angle,b=base
                a=pts[tree.query_ball_point(xy[k],15.1)].copy()
                a[:,:2]-=xy[k]
                for typ,p,h,z,dx,dz in calibrated(k,a,base):
                    valid=(a[:,5]==a[:,6])&(abs(h)<2.5)&(abs(h-z)<1.50)
                    dist=np.linalg.norm(p-c,axis=1)
                    az0=az(*(p-c).T)
                    delta=h-z
                    vals=dict(id=k,series=t,adjust=typ)
                    if typ!='без':shifts.append(dict(**vals,E=dx[0],N=dx[1],Z=dz))
                    v=(p-c)@unit(angle)
                    u=(p-c)@unit(angle+90)
                    if k in ['C','F','N7','N3','N2','L2','L4','A']:
                        idx=(v>=.0)&(v<=9)&(abs(u)<=1.4)&(a[:,5]==a[:,6])
                        for i in np.flatnonzero(idx&(abs(h)<=2.5)):
                            rpts.append(dict(**vals,deg=angle,s=v[i],cross=u[i],x=a[i,0],y=a[i,1],
                                         raw_z=a[i,2],old=h[i],now=z[i],excess=delta[i],
                                         cl=int(a[i,3]),strip=int(a[i,4]),n=int(a[i,6])))
                    rel=(dist>=2.)&(dist<=8.5)&valid
                    # Для проверки старых соседних направлений поворачиваем то же окно.
                    if t in [dates[4],dates[6],dates[10]]and typ!='без':
                        for j in np.arange(0,360,5):
                            ok=rel&(diff(az0,j)<=15)
                            tv=ok&np.isin(a[:,3],[2,8])
                            multi.append(dict(**vals,deg=j,n=ok.sum(),n28=tv.sum(),
                                  old85=quant(h[ok],.85),now85=quant(z[ok],.85),med=quant(delta[ok],.5),
                                  med28=quant(delta[tv],.5),min25=quant(delta[ok],.25),max75=quant(delta[ok],.75)))
                    for w in [.6,1.2]:
                        for d0,d1 in [(2,8.5),(2,5.5),(5.5,8.5)]:
                            use=valid&(abs(u)<=w)&(v>=d0)&(v<d1)
                            for typ2,m in [('последние',use),('2 и 8',use&np.isin(a[:,3],[2,8]))]:
                                if not m.any():continue
                                prof.append(dict(**vals,deg=angle,classes=typ2,half=w,from_m=d0,to_m=d1,n=m.sum(),
                                     span=width(v[m]),h85=quant(h[m],.85),z85=quant(z[m],.85),
                                     q10=quant(delta[m],.1),median=quant(delta[m],.5),q90=quant(delta[m],.9),
                                     high=np.sum(delta[m]>=.2),low=np.sum(delta[m]<=-.2)))
    out('direction-points.csv',rpts,nd=5)
    out('direction-shifts.csv',shifts)
    out('direction-raw.csv',prof)
    out('direction-rank.csv',multi)
if __name__=='__main__':main()
