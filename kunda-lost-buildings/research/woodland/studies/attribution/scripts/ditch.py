"""Ограничивает ли канава доступ с востока? Выровненные поперечники дороги 17170."""
from area_grid import *
from pit_g import idw
import shapely
east=next(g for a,g in roads()if a['etak_id']==5063426)
def center(g,s):return shapely.get_coordinates(shapely.line_interpolate_point(g,s))
def local(g,s):
    t=center(g,s)
    v=center(g,s+2)-center(g,s-2);v=v/np.linalg.norm(v,axis=1)[:,None]
    return t,v[:,::-1]*[1,-1] # справа по направлению оцифровки (запад для 17170)
def at(k):
    r=next(r for r in dt('transit')if r['year']=='2021' and r['source']=='2019'and r['id']==k and r['model']=='прямая')
    c=xy[k]+[float(r['east']),float(r['north'])]
    return east.project(Point(c+float(r['length'])*unit(float(r['face']))))
places={k:at(k)for k in ['L1','L6']}
s=np.arange(82,287,.25)
x=np.arange(0.,13.01,.25)
cp,vv=local(east,s)
xy0=cp[:,None,:]+x[None,:,None]*vv[:,None,:]
def ditch(stamp):
    p=points(cloud('598640',stamp))
    p=p[(p[:,0]>640500)&(p[:,0]<640670)&(p[:,1]>6598170)&(p[:,1]<6598460)]
    depth,near=idw(p,xy0)
    # Отсчёт от локального отрезка, соединяющего края. Двойной фильтр для редких серий.
    z=ndi.gaussian_filter(depth,(1,.7))
    side1=np.median(z[:,10:15],axis=1);side2=np.median(z[:,34:39],axis=1)
    g=side1[:,None]+(side2-side1)[:,None]*(x-3)[None,:]/6.-z
    M=(x>=4)&(x<=7.5)
    score=g[:,M].max(1)
    ix=x[M][g[:,M].argmax(1)]
    gap=ndi.minimum_filter1d(score,11)
    rows=[]
    for k,j in places.items():
        i=np.abs(s-j)<=1.25
        b=np.abs(s-j)<=20
        rows.append(dict(id=k,series=stamp,s=j,mean_m=np.median(score[i]),bottom_m=np.median(ix[i]),
                        nearest_p95=np.quantile(near[i,10:39],.95),
                        centre_pavement_m=np.median(z[i,0]),low_m=np.median(np.min(z[i][:,M],axis=1)),
                        nearby_m=np.median(score[b]),within20_share20=np.mean(score[b]>.20),
                        best_2m=ndi.maximum_filter1d(score,9)[b].min(),
                        cut2_below15=np.sum(ndi.maximum_filter1d(score,9)[b]<.15)))
    return rows,score,z,near
if __name__=='__main__':
    rows=[];sec=[]
    for d in dates:
        a,sc,z,near=ditch(d)
        rows+=a
        for k,r in places.items():
            m=np.abs(s-r)<=1.25
            for i,b in enumerate(x):
                sec.append([k,d,b,np.median(z[m,i]),np.median(near[m,i])])
    out('ditch.csv',rows)
    out('ditch-section.csv',sec,'id series west_m z_m nearest_m')
