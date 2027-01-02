"""Одинаковая геометрия входа, откосов, дна и валов для проверочных объектов."""
from bench_data import *
from scipy.ndimage import gaussian_filter as gf
import cv2 as cv
cv.setNumThreads(1)
cases={'осн':(0,2.5,10,14,.22,.46),'метка':(0,.71,10,14,.22,.46),
 'волна':(0,2.5,10,14,.22,.46),'волнаР':(1,2.5,10,14,.22,.46),
 'место':(0,4,10,14,.22,.46),'фон':(0,2.5,8,12,.22,.46),
 'мельче':(0,2.5,10,14,.15,.46),'глубже':(0,2.5,10,14,.30,.46),
 'сглажено':(0,2.5,10,14,.22,.70),
 **{'редко'+str(j):(j,2.5,10,14,.22,.46)for j in range(1,4)}}
def planefit(a,d,rin,rout):
    q=np.column_stack([X.ravel(),Y.ravel(),np.ones(X.size)])
    k=np.flatnonzero(((R>=rin)&(R<=rout)&(d<2.1)).ravel())
    if len(k)<120:return None
    v=a.ravel()
    for _ in range(4):
        if len(k)<120:return None
        w=np.linalg.lstsq(q[k],v[k],rcond=None)[0];res=v-q@w
        z=res[k];mad=np.median(abs(z-np.median(z)))
        k=k[abs(z-np.median(z))<=max(.19,3*1.4826*mad)]
    return res.reshape(a.shape),np.linalg.norm(w[:2]),mad
def rect(m):
    if not m.any():return np.nan,np.nan,np.nan
    (_,wh,axis)=cv.minAreaRect(np.float32(np.c_[X[m],Y[m]]))
    if wh[0]<wh[1]:axis+=90
    lo,wi=np.sort(wh)[::-1]+.5
    return lo,wi,(90-axis)%180
def centroid(mask):return np.array([X[mask].mean(),Y[mask].mean()])
def view(z,x,y):
    return ndi.map_coordinates(z,[h-y/.5,h+x/.5],order=1,mode='nearest')
rad=np.arange(0,17.51,.25)[None,:,None]
ang=np.deg2rad(np.arange(0,360,5))[None,None,:]
cross=np.array([-.5,0,.5])[:,None,None]
ex=rad*np.sin(ang)+cross*np.cos(ang)
ny=rad*np.cos(ang)-cross*np.sin(ang)
def passage(u,c,depth,body):
    z=view(u,c[0]+ex,c[1]+ny).mean(0)
    # От центра к наиболее низкой полосе 1 м через бровку. Максимум до 8.5 м.
    peaks=z[:35].max(0)
    j=peaks.argmin()
    reach=z[8:35]-z[:27]
    grade=reach.max(0)/2
    # Насколько широк низкий сектор, включающий найденный минимум.
    y=np.roll(peaks-peaks[j],36-j)
    width=min(np.argmax(np.r_[y[37:]>.1,True])+np.argmax(np.r_[y[35::-1]>.1,True])+1,72)
    # Конец измерения через 2,5 м за контуром на оси каждой полосы, важно для длинных ям.
    m=view(body.astype(float),c[0]+ex[1],c[1]+ny[1])>=.5
    rim=np.max(m*rad[0],0)
    end=np.maximum(3.,rim+2.5)
    valid=(rad[0]<=end)
    intact=~(valid&((np.abs(c[0]+ex)>18)|(np.abs(c[1]+ny)>18)).any(axis=0)).any(0)
    newhigh=np.where(valid,z,-np.inf).max(0)
    newstep=np.where(valid[8:],z[8:]-z[:-8],-np.inf).max(0)/2
    newj=np.where(intact,newhigh,np.inf).argmin()
    return dict(точность_края=intact.mean(),радиус_макс=rim.max(),адапт_аз=newj*5,
        адапт_выход=newhigh[newj],адапт_уклон=newstep[newj],адапт_гребень=np.median(newhigh),
        адапт_контраст=np.median(newhigh)-newhigh[newj],адапт_относ= newstep[newj]/max(np.median(newstep),.02),
        аз_выход=j*5,высота_выхода=peaks[j],напротив=peaks[(j+36)%72],
        сектор=width*5,гребень=np.median(peaks),охват=np.mean(peaks>=.15),
        бок_верх=np.percentile(peaks,85),контраст=np.median(peaks)-peaks[j],
        уклон_выхода=grade[j],мин_уклон=grade.min(),
        медиана_уклон=np.median(grade),асимметрия=np.std(z[5:33],axis=1).mean()/depth,
        сбоку=np.mean([peaks[(j-18)%72],peaks[(j+18)%72]]))
def measure(k,case,src=None):
    seed,radius,rin,rout,cut,sig=cases[case]
    z,d=load(k,seed)if src is None else src
    r=dict(id=k,проба=case,статус='мало точек')
    z0=gf(z,sig/.5)
    if np.quantile(d[R<4],.9)>2.0:return r
    q=planefit(z0,d,rin,rout)
    if q is None:return r
    u,slp,mad=q
    loc=z0-gf(z,8)
    if case.startswith('волна'):u=loc.copy()
    at=np.argmin(np.where(R<=radius,loc,np.inf))
    r.update(уклон_фона=slp,шум=mad,отклик=-loc.flat[at],понижение=-u.flat[at],неблизко=d.flat[at],
        mx=X.flat[at],my=Y.flat[at])
    def fail(m):
        r.update(статус=m)
        return r
    if d.flat[at]>2.:return fail('мало точек')
    if u.flat[at]>-cut or -loc.flat[at]<.16:return fail('нет выраженного понижения')
    v,m=ndi.label(u< -cut)
    body=v==v.flat[at]
    if body.sum()<9 or u[body].min()>-.35:return fail('малое')
    if np.any(body&(R>=14)):return fail('слилось или обрезано')
    if np.percentile(d[body],90)>1.85:return fail('разрежено')
    zmin=np.quantile(u[body],.05)
    if zmin>-.30:return fail('мелкое')
    l,w,b=rect(body)
    area=.25*body.sum()
    # Нельзя приписывать часть дна за пределами контура понижения.
    base=body&(u<=zmin+.25)
    center=centroid(body)
    a0=centroid(base)
    if np.linalg.norm(center)>5.:return fail('центр далеко')
    px,py=np.gradient(z0,.5)
    mild=base&(np.hypot(px,py)<=.2)
    narrow=body&(u<=zmin*.65)
    a,b0,theta=rect(base)
    # Полоса до 3,5 м вокруг наружного контура. Подсчёт земляной массы условный.
    edge=(ndi.distance_transform_edt(~body)*step<=3.5)&~body
    bank=np.maximum(0,u[edge]-.1).sum()*.25
    earth=np.maximum(0,-u[body]).sum()*.25
    r.update(статус='измерено',длина=l,ширина=w,ось=b,вытянутость=l/w,площадь=area,заполнение=area/(l*w),
             глубина=-zmin,выемка=earth,насыпь=bank,баланс=bank/earth,дно=.25*base.sum(),дно_L=a,дно_W=b0,
             дно_пологая_часть=.25*mild.sum(),доля_низ=narrow.sum()/body.sum(),доля_объём=earth/(area*-zmin),
             cx=center[0],cy=center[1],смещение_дна=np.linalg.norm(center-a0)/l,уклон_борт=np.percentile(np.hypot(px[body],py[body]),80))
    r.update(passage(u,center,-zmin,body))
    return r
def batch(ks):
    result=[]
    for j,k in enumerate(ks):
        src=load(k)
        for t,conf in cases.items():
            r=measure(k,t,src if not conf[0]else None)
            result.append(r)
        if j%100==99:print(j+1,flush=True)
    keys=list(dict.fromkeys(z for r in result for z in r))
    out('bench-measure.csv',[[r.get(z,'')for z in keys]for r in result],keys,4)
if __name__=='__main__':batch([r['id']for r in dt('bench-index')])
