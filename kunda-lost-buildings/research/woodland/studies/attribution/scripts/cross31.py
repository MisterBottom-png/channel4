"""Дополнительная двойная линия в 79-м квартале. Сохраняет оба толкования и перестановки."""
from trail import *
from woodland import ensemble,projected,hs,rel
from aims_test import hv,allroads,allperms,variants,product,road_at,diff
# Посередине между тонкой сплошной и штрихами в окне плана II, WID=2420.
# Ручки добавляются в общую сеть после первой серии опытов, не меняют испытания на севере.
line31=np.array([[176,296],[198,285],[221,276],[264,255],[291,235],[301,220],[310,201]])+[1449,1898]
def cross31(h=None):
    return LineString(projected(1931,line31,h))
def corner31(h=None):
    return LineString(projected(1931,[[1459,1647],[1684,1972],[1867,2217]],h))
def comb(h=None):
    return list(lines(1931,h).items())+[('возможный путь',cross31(h))]
def net(key):
    x=allroads(False)
    x['1931+']=comb()
    return x
def subtest(dirs,angles):
    pp=allperms(len(angles))
    v=np.cos(np.radians(angles[pp][:,None,:]-dirs[None,:,:]))
    n=v.shape[2]
    return v.mean(axis=2),(v.sum(axis=2)-v.min(axis=2))/(n-1)
def calcs():
    res=[];measure=[];joint=[];b=[];lin=[]
    tab0=dict([(x[0],x[-1])for x in diagrams() if x[1]in ['все','WMS','отрезок']])
    for key,h in ensemble(1931).items():
        g=cross31(h)
        for ii,z in enumerate(g.coords):lin.append([key,ii,*z])
        sample=np.array([np.array(g.interpolate(x,normalized=True).coords[0]) for x in np.linspace(0,1,101)])
        for k,r in tab0.items():
            ds0=np.array([r.distance(Point(x))for x in sample])
            b.append(dict(variant=key,map=k,cross_delta=np.linalg.norm(np.array(g.coords[-1])-np.array(r.coords[-1])),
                        med=np.median(ds0),q90=np.quantile(ds0,.9),full=ds0.max(),overlap15=np.mean(ds0<=15)))
        p=comb(h);t=hv('1м',S,2021)
        for k in S+['G','T68','стр.1024','T66','T67']:
            a=known[k]
            d=foot(a,p)
            r=foot(a,[p[-1]])
            lo=float(t[S.index(k)])if k in S else 40 if k=='T68'else np.nan
            res.append(dict(variant=key,id=k,angle=lo,**d,dev=diff(d['toward'],lo),newdist=r['distance'],
                        newheading=r['toward'],newdev=diff(r['toward'],lo),newend=r['end']))
    for ss,ks in [('A–F',S),('A–E',S[:5]),('без A,C',list('BDEF'))]:
        networks=net(ss)
        for name0,h in ensemble(1931).items():
            if name0=="основа": continue
            networks['1931+ '+name0]=comb(h)
        d=np.array([[foot(known[k],lines0)['toward'] for k in ks] for lines0 in networks.values()])
        for t,yr in product(variants+['az7','az9'],years):
            a=hv(t,ks,yr)
            sc,drop=subtest(d,a)
            if t=='TIN'and yr==2019:
                best=sc.copy();bestdrop=drop.copy()
            best=np.maximum(best,sc);bestdrop=np.maximum(bestdrop,drop)
            for i,k in enumerate(networks):
                col=sc[:,i]
                err=diff(a,d[i])
                measure.append(dict(group=ss,year=yr,method=t,net=k,normal=np.mean(err),worst=err.max(),facing=np.sum(err<90),
                                    score=col[0],tail=np.sum(col>=col[0]-1.e-9),m=len(col)))
            if t=='1м' and yr==2021:thin=sc.copy()
        for case,z in [('метр',thin),('все',best),('без худшего',bestdrop)]:
            for n in [8,9,len(networks)]:
                cols=z[:,:n].max(1)
                joint.append(dict(group=ss,mode=case,layers=n,score=cols[0],tail=np.sum(cols>=cols[0]-1.e-9),
                             m=len(cols),prob=np.mean(cols>=cols[0]-1.e-9)))
    out('cross31-layers.csv',measure)
    out('cross31-test.csv',joint)
    out('cross31-near.csv',res)
    out('cross31-shapes.csv',b)
    out('cross31-line.csv',lin,'variant i E N')
if __name__=='__main__':calcs()
