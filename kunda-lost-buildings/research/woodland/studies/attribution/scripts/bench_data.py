"""Окна контроля в собственной системе метров источника. Привязка осей сетки — север вверх."""
from fi_control import *
from ee_control import get
from points import points,cloud,clusters
from scipy import ndimage as ndi
from scipy.interpolate import LinearNDInterpolator
from functools import lru_cache
import zlib,sys
bench=C/'bench'
bench.mkdir(exist_ok=True)
step=.5
h=36
X,Y=np.meshgrid(np.arange(-h,h+1)*step,np.arange(h,-h-1,-1)*step)
R=np.hypot(X,Y)
def patch(k):return bench/(k.replace(':','-')+'.npz')
def metadata(k,u,t,q,x,y,how,ang='',status='центр',reg=''):
    return dict(id=k,участок=u,тип=t,страна=q,E0=x,N0=y,метод=how,вход=ang,уровень=status,запись=reg)
def finn():
    a=getfi();t=cKDTree(a[:,:2])
    for r in dt('fi-control'):
        k,u,f=r['id'],r['участок'],r['функция']
        xy=np.array([float(r['E']),float(r['N'])])
        p=a[t.query_ball_point(xy,28.99)].copy()
        p[:,:2]-=xy
        y='план'if k.startswith('K')and u.startswith('Коверхар')else 'центр'
        if k.startswith(('SI','PE')):y='район'
        if f in ('неясно','неразборчиво','возможно укрытие','возможно погреб','палатка'):y='исключён'
        if f in ('пулемёт','противотанковая','орудие'):f='огневая'
        if f=='картофель, район':f='картофель'
        yield metadata(k,u,f,'FI',*xy,'LAZ',r['вход_град'],y,r['реестр']),p
def potato():
    tab=read(D/'storage/origin.csv')
    z=np.load(D/'storage/samples.npz')
    for r in tab:
        if r['epsg']!='3301' or r['group']in ('N3','Uljaste'):continue
        k=r['key']
        yield metadata('P-'+k,r['code'],'картофель','EE',float(r['e']),float(r['n']),'точки','','район',r['code']),z[k]
def prior(i,r):
    s=r['set']
    if i in (2,8,10,11,12,13,14):return 'землянка'
    if i in (9,54):return 'огневая'
    if i in (15,16,17,18,19) or s=='Silo':return 'силос'
    return {'Vehicle':'машина','potato':'картофель','Potato':'картофель','craters':'воронки',
            'Hidden':'подполье','Civilian shelter':'гражданское','Resistance':'подполье'}.get(s,'фон')
# Одинаковый поиск у неприцельных эстонских карточек в пределах указанного охвата.
def coarsecenter(g,d,u):
    mid=len(g)//2
    a=ndi.gaussian_filter(g,1)-ndi.gaussian_filter(g,8)
    l,n=ndi.label(a<-.22)
    maxr=min(max(u,12),mid*step-18.5,100)
    items=[]
    for i,slc in enumerate(ndi.find_objects(l),start=1):
        m=l[slc]==i
        if m.sum()<9:continue
        j,x=np.nonzero(m);j+=slc[0].start;x+=slc[1].start
        dist=np.hypot(x.mean()-mid,j.mean()-mid)*step
        if dist>maxr or -a[j,x].min()<.35 or np.percentile(d[j,x],90)>2.0:continue
        items.append((dist,int(np.rint(j.mean())),int(np.rint(x.mean())),m.sum()*.25))
    j,x,ar=(mid,mid,0)if not items else min(items)[1:]
    return np.array([x-mid,mid-j])*step,ar,len(items),maxr
def align_ee(r,g,d):
    off,a,n,lim=coarsecenter(g,d,float(r['extent_m']or 0))
    j,x=(np.array([-off[1],off[0]])*2).astype(int)+len(g)//2
    sl=np.s_[j-h:j+h+1,x-h:x+h+1]
    return off,a,n,lim,g[sl],d[sl]
def interp(p,x=X,y=Y):
    p=p[np.isfinite(p).all(1)]
    if len(p)<10:return x*0,x*0+100
    v=LinearNDInterpolator(p[:,:2],p[:,2])(x,y)
    dist=cKDTree(p[:,:2]).query(np.stack([x,y],2))[0]
    m=~np.isfinite(v)
    if m.any():
        if m.all():return x*0,x*0+100
        v[m]=v[tuple(ndi.distance_transform_edt(m,return_indices=True,return_distances=False))][m]
        dist[m]=np.maximum(dist[m],4.)
    return v,dist
def estonian():
    source={r['код']:r for r in dt('ee-control-sites')}
    priorlist=read(I/'data/eelis.csv')
    allbase=[]
    for k,r in source.items():
        p=get(k).copy()
        en=np.array([float(r['E']),float(r['N'])])
        p[:,:2]-=en
        w=float(r['окно_м'])-4
        field=np.arange(-w,w+.01,.5)
        z,d=interp(p,*np.meshgrid(field,-field))
        t=r['тип']
        if t=='для дорог':t='добыча'
        status=('исключён' if k=='292:KEL:001'else 'район'if t in ('склад после подрыва','оборона','воронки')or k in ('192:KEL:002','353:KEL:002','865:KEL:005','285:KAR:004','460:KAR:001')else 'объект')
        if k=='460:KAR:001':status='исключён'
        off,ar,n,lim,a,b=align_ee({'extent_m':r['охват_м']},z,d)
        p[:,:2]-=off
        p=p[(abs(p[:,:2])<26).all(1)]
        allbase.append([k,*en,*off,lim,n,ar,r['название']])
        yield metadata(k,k,t,'EE',*(en+off),'LAZ',180 if k in ('702:KEL:001','707:KAR:003')else '',status,k),p
    for i,r in enumerate(priorlist):
        k=r['id']
        # Дубли Магасимаа пропускаются. Точные ямы из старой выборки есть в potato().
        if k=='887:KEL:002':continue
        t=prior(i,r)
        st='исключён'if t=='фон'or i in (11,44)else 'район'if float(r['extent_m']or 0)>12 or i in (12,13)else 'объект'
        with np.load(I/'data/estonia'/r['filename'])as z:
            off,ar,n,lim,a,b=align_ee(r,z['g'].astype(float),z['d'].astype(float)*.05)
        en=np.array([float(r['easting']),float(r['northing'])])
        allbase.append([k,*en,*off,lim,n,ar,r['title']])
        yield metadata(k,k,t,'EE',*(en+off),'сетка',r['reported_direction'],st,k),[a,b]
    out('bench-offsets.csv',allbase,'код E N dx dy радиус_м кандидаты площадь_выбора_м2 название')
def target():
    for y in [2022,2019,2021]:
        for idx,s in enumerate(clusters):
            a=points(cloud(s,str(y)+('_tava'if y==2022 else '_madal')),(2,))
            for k in (N+L if idx else S+['G']):
                p=a[(abs(a[:,:2]-xy[k])<=25).all(1)].copy()
                p[:,:2]-=xy[k]
                label=k if y==2022 else k+'_'+str(y)
                yield metadata(label,k,group(k),'EE',*xy[k],'LAZ','','цель',y),p
def bowls():
    # Простые формы без проёмов. Положение и ориентация от освещения не зависят.
    for l,w in [(4,4),(6,6),(8,8),(10,7),(8,3),(10,3),(16,5.5)]:
        for dep in [.65,1.3,1.8]:
            for bank in [0,.28]:
                r=np.hypot(X*2/l,Y*2/w)
                z=-dep*np.maximum(0,1-r**2)+bank*np.exp(-((r-1.18)*min(l,w)/1.6)**2)
                yield metadata(f'M{l}-{w}-{dep}-{bank}','чаша','чаша','—',0,0,'модель','','модель'),[z,X*0]
def build():
    index=[]
    for a in (finn,potato,estonian,target,bowls):
        for r,v in a():
            k=r['id']
            if isinstance(v,list):
                z,d=v;p=np.empty((0,3))
            else:
                p=v
                z,d=interp(p)
            assert z.shape==X.shape,(r,z.shape)
            m=(R<10)
            count=int(np.sum((p[:,:2]**2).sum(1)<=100))
            den=count/(100*np.pi)if len(p)else np.nan
            r.update(точек_м2=den,пустота95_м=np.quantile(d[m],.95))
            index.append(r)
            np.savez(patch(k),z=z,d=d,p=p)
        print(a.__name__,len(index),flush=True)
    assert len(set(q['id']for q in index))==len(index)
    out('bench-index.csv',index)
def load(k,seed=0):
    with np.load(patch(k))as a:
        if not seed or len(a['p'])<20:return a['z'],a['d']
        p=a['p']
    den=np.sum((p[:,:2]**2).sum(1)<100)/(100*np.pi)
    if den<=.55:
        with np.load(patch(k))as a:return a['z'],a['d']
    rng=np.random.default_rng(zlib.crc32(k.encode())+seed)
    return interp(p[rng.random(len(p))<.55/den])
if __name__=='__main__':build()
