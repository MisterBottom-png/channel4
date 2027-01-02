"""Проверка различий между 2013, 2014, 2016, 2018 годами при неизменных координатах.
Отдельный результат для крон, разрезов в бороздах и маленьких соседей L8 и F."""
from rows_test import *
def bare(s0,t):
    g=cloud(s0,t)
    if int(g['hcount'])>=1e7:
        raise ValueError('Нужны все классы LAS')
    p=np.c_[g['x'].astype(float)+float(g['x0']),g['y'].astype(float)+float(g['y0'])]
    return np.c_[p,g['z'],g['rn']==g['nr'],g['c'],g['p']]
def q(a,t):
    if not len(a):return np.nan
    return np.quantile(a,t)
def dr(f,g,x):
    return x[:,2]-(surface(f,x[:,:2])+surface(g,x[:,:2]))*.5
def main():
    rows=[];sample=[];ref=[]
    for site,s0 in zip('SN',clusters):
        f=smooth(area(site,2019));g=smooth(area(site,2021));m=pieces(site,2019)
        for t in dates[3:7]:
            a=bare(s0,t)
            tree=cKDTree(a[:,:2])
            for k in targets(site):
                c=known[k]
                if (abs(c-origin[site])>np.array([153 if site=='S' else 185]*2)).any():continue
                tb=a[tree.query_ball_point(c,15.)]
                h=dr(f,g,tb)
                r=np.linalg.norm(tb[:,:2]-c,axis=1)
                z=surface(m,tb[:,:2],'g')
                valid=np.isfinite(z)&np.isfinite(h)
                m1=(r<=12)&(r>=5)&valid
                near=m1&(tb[:,4]==2)
                dz=q(h[near],.5)
                use=(r<2.1)&(z<-.22)&(tb[:,3]==1)&valid
                core=use&(h<.9)
                outer=h[near]-dz
                base=dict(id=k,series=t)
                rows.append(dict(**base,raw=m1.sum(),p90=q(h[m1],.9),trees=np.sum(h[m1]>6),
                                 ground=near.sum(),shift=dz,mad=q(abs(outer),.5),
                                 inner=use.sum(),low=core.sum(),class2=np.sum(core&(tb[:,4]==2)),
                                 above=h[core].min()if core.any()else np.nan,
                                 med=q(h[core],.5),corrected=q(h[core],.5)-dz,
                                 p90_diff=q(h[core],.90),z_old=q(z[core]+h[core]-dz,.5),
                                 z_new=q(z[core],.5)))
                if k in ['стр.1036','стр.1024','стр.433','стр.1043','стр.1037']:
                    for i in np.flatnonzero(use):
                        sample.append(dict(**base,E=tb[i,0],N=tb[i,1],Z=tb[i,2],cl=int(tb[i,4]),
                                           strip=int(tb[i,5]),dz=h[i],delta=h[i]-dz,ref=z[i]))
            # Смещения окна на 3–30 м, соседние полосы, кроны. Положение выбрано по серии 2019 г.
            if site=='S':
                c=known['стр.1036']
                th=float(next(i['angle']for i in dt('area-key')if i['row']=='стр.1036'))
                data=a[tree.query_ball_point(c,38)]
                h=dr(f,g,data)
                along0=(data[:,:2]-c)@unit(th);side=(data[:,:2]-c)@unit(th+90.)
                for u,v in product(range(-6,7),range(-10,11)):
                    if (u*5)**2+(v*3)**2>901:continue
                    ok=(abs(along0-u*5)<2.)&(abs(side-v*3)<.66)&(data[:,3]==1)
                    x=data[ok&(h<.9)]
                    hh=h[ok&(h<.9)]
                    dh=surface(m,x[:,:2],'g')
                    ref.append(dict(series=t,u=5*u,v=3*v,n=len(x),low=np.sum(dh<-.22),z=q(dh,.50),
                                    rise=q(hh,.50),min=q(hh,.0),max=q(hh,1.)))
    out('area-time.csv',rows)
    out('area-time-points.csv',sample)
    out('area-time-control.csv',ref)
if __name__=='__main__':main()
