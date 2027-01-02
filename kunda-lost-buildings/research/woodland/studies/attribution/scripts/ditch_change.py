"""Проверка искусственного исчезновения канавы при редкой съёмке.
Вычитается смещение уровня проезжей части по соседним 20 м дороги."""
from ditch import *
def bins(ref,year):
    z0=cloud('598640',year)
    p=points(z0)
    mask=(p[:,0]>640520)&(p[:,0]<640650)&(p[:,1]>6598220)&(p[:,1]<6598425)
    p=p[mask]
    e0=cKDTree(cp)
    ds,ii=e0.query(p[:,:2])
    x0=np.sum((p[:,:2]-cp[ii])*vv[ii],axis=1)
    valid=(ds<16)&(s[ii]>=100)&(s[ii]<250)
    p=p[valid];x0=x0[valid];ii=ii[valid]
    a=surface(ref,p[:,:2],'z')
    p21=np.c_[p[:,:2],a]
    def deficit(pts):
        z,near=idw(pts,xy0)
        z=ndi.gaussian_filter(z,(1,.7))
        side1=np.median(z[:,10:15],axis=1);side2=np.median(z[:,34:39],axis=1)
        g=side1[:,None]+(side2-side1)[:,None]*(x-3)[None,:]/6.-z
        return g[:,(x>=4)&(x<=7.5)].max(1)
    y1=deficit(p);y2=deficit(p21)
    for k,j in places.items():
        window=np.abs(s[ii]-j)<=19
        frame=np.abs(s-j)<=19
        road=window&(abs(x0)<2)
        pit=window&(x0>=4.75)&(x0<6.25)
        rim=window&(x0>=8.25)&(x0<=10.25)
        def delta(q):
            return np.median(p[q,2]-a[q]) if q.any() else np.nan
        dr=delta(road)
        samples=(p[pit,2]-a[pit])-dr
        yield [k,year,road.sum(),pit.sum(),rim.sum(),np.median(y1[frame]),np.median(y2[frame]),dr,delta(pit)-dr,
               delta(rim)-dr,np.mean(samples>.15),*np.quantile(samples,[.1,.9])]
if __name__=='__main__':
    m=area('N',2021)
    out('ditch-change.csv',[r for d in dates for r in bins(m,d)],
        'id series road_count bottom_count outside_count measured_m simulated_m road_m bottom_m outside_m raised15 p10 p90')
