"""Проверка двух конкурирующих низких участков вала в прежней модели.
Импортируется оригинальный measure.py без вызова кода записи. Срезы для двух ЛА.
"""
from oj import *
import sys
sys.path.insert(0,str(I/'scripts'))
import measure as old
from scipy.interpolate import LinearNDInterpolator
from scipy.spatial import cKDTree
import math
d=np.arange(360)
r=np.arange(0,8.51,.1)
east,north=unit(d)
def surface(k,y,las):
    x,z0,t=las[f'{k}_{y}'].T.astype(float)
    rr=np.hypot(x,z0)
    m=(rr>=9)&(rr<=15)
    p=np.c_[x,z0,np.ones(len(x))]
    for _ in range(3):
        h=np.linalg.lstsq(p[m],t[m],rcond=None)[0]
        res=t-p@h
        q=np.abs(res-np.median(res[m]))
        m=m&(q<max(.2,3*1.4826*np.median(q[m])))
    z=LinearNDInterpolator(p[:,:2],t-p@h)(old.u,old.v)
    if not np.all(np.isfinite(z)):
        miss=~np.isfinite(z)
        j=cKDTree(p[:,:2]).query(np.c_[old.u[miss],old.v[miss]])[1]
        z[miss]=res[j]
    return old.gf(z,2),h
def full(z,c,sm=.4):
    a=old.radial(z,r[:,None],*c)
    return old.gf1(a,max(1.,math.degrees(sm/5.)),axis=1,mode='wrap')
def sector(p,angle,rng=45):
    return int(np.argmin(np.where(diff(d,angle)<=rng,p,np.inf)))
def pick(p,a=20):
    return sector(p,a),sector(p,a+180)
def run():
    base={k:{}for k in N+L+S}
    checks=[];profiles=[];test=[];rep=[]
    correct={(z['id'],int(z['year'])):(int(z['azimuth']),int(z.get('raw',z.get('azimuth_raw')))) for z in data('bank-main')+data('slot-banks') if z['id']in base}
    for path,cases in [('Kunda-ground.npz',N+S),('slot-ground.npz',L)]:
        with np.load(I/'data'/path)as las:
            for k in cases:
                for y in years:
                    z,h=surface(k,y,las)
                    c=np.array(old.triplet(z)[2])
                    a=full(z,c)
                    tilt=full(old.u*h[0]+old.v*h[1],c)
                    b=a+tilt
                    t=int(a.max(0).argmin());v=int(b.max(0).argmin())
                    assert (t,v)==correct[k,y],(k,y,t,v,correct[k,y])
                    base[k][y]=(z,h,c)
                    ax=20 if k in ['N2','L2'] else int(correct[k,2021][0])
                    for typ,A0 in [('без_склона',a),('с_уклоном',b)]:
                        p=A0.max(0);ix=p.argmin()
                        j,g=pick(p,ax)
                        other=np.where(diff(d,ix)>=70,p,np.inf).argmin()
                        checks.append([k,y,typ,*c,*h,ix,p[ix],other,p[other],p[other]-p[ix],j,p[j],r[np.argmax(A0[:,j])],g,p[g],r[np.argmax(A0[:,g])],p[g]-p[j]])
                    if k not in ['N2','L2']:continue
                    for i in d:
                        profiles.append([k,y,i,a[:,i].max(),r[np.argmax(a[:,i])],b[:,i].max(),r[np.argmax(b[:,i])],tilt[np.argmax(a[:,i]),i]])
                    for f in np.arange(101)/100:
                        A1=a+f*tilt;p=A1.max(0);j,g=pick(p,ax)
                        test.append([k,y,f,j,p[j],g,p[g],p[g]-p[j],p.argmin()])
    out('rim-replay.csv',checks,'id year surface centreE centreN slopeE slopeN Z low_deg peak_m rival_deg rival_m gap70_m az1 z1 r1 az2 z2 r2 z2_minus_z1_m',nd=6)
    out('rim-angle.csv',profiles,'id year az p_m limit_m rawp_m rawlim_m tilt_at_p_m',nd=6)
    out('rim-slope.csv',test,'id year slope_fraction az1 z1 az2 z2 z2_minus_z1_m global_angle',nd=6)
    # Оба года, ТО ЖЕ начало лучей. Сравнение перепадов высоты без влияния общей разности высот.
    # Ошибка по типу поверхности и по объектовому блоку, не по всем 360 коррелированным азимутам.
    for k,item in base.items():
        cc=np.mean([v[2] for v in item.values()],axis=0)
        for typ in ['без_склона','с_уклоном']:
            peaks=np.array([full(z if typ=='без_склона'else z+old.u*h[0]+old.v*h[1],cc).max(0) for z,h,c in item.values()])
            q=peaks[1]-peaks[0]
            rr=np.abs(q[:180]-q[180:])
            a0=20 if k in ['N2','L2']else correct[k,2021][0]
            pair=[pick(w,a0)for w in peaks]
            alt=np.array([p[g]-p[j]for p,(j,g)in zip(peaks,pair)])
            rep.append([k,typ,*cc,*np.quantile(abs(q-np.median(q)),[.50,.90]),*np.quantile(rr,[.50,.90]),*pair[0],*pair[1],*alt,abs(alt[1]-alt[0])])
    out('rim-repeat.csv',rep,'id surface centreE centreN med_peak_m p90_peak_m med_opposite_m p90_opposite_m az1_19 az2_19 az1_21 az2_21 difference19_m difference21_m change_m',nd=6)
if __name__=='__main__':run()
