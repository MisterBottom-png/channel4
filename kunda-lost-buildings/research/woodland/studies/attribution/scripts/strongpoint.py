"""Схема 7./532. Привязка двух частей порознь, точки L-EST97, м. Вся геометрия снята без ям."""
from oj import *
from port import norm,go,inv,pv
from schools import marks,school
def fit(a,b,method='sim'):
    if method=='aff':return np.linalg.lstsq(np.c_[a,np.ones(len(a))],b,rcond=None)[0]
    z=(a[:,0]-1j*a[:,1]);w=b[:,0]+1j*b[:,1]
    s,t=np.linalg.lstsq(np.c_[z,np.ones(len(z))],w,rcond=None)[0]
    if method=='scale':
        s=s/abs(s)*.203;t=(w-s*z).mean()
    return np.array([[s.real,s.imag],[s.imag,-s.real],[t.real,t.imag]])
def rms(d):return np.sqrt((d**2).mean())
# x,y на оригинале 1951, x,y на старой ортофотокарте, пиксель
a1=np.array([
 [3756,540,1024,239],   # развилка к северу
 [3657,557,920,263],   # переправа
 [3510,616,765,320],   # изгиб дороги
 [3463,594,707,304],   # ж/д со стороны порта
 [3306,1403,557,1140], # пересечение на ЮЗ
 [3481,1504,717,1260], # кровля горизонтальная
 [3515,1591,758,1350], # кровля вертикальная
 [3520,1694,767,1458], # кровля вертикальная южнее
 [3460,1148,695,895],  # изгиб дороги посередине
 [3516,996,754,732],   # сама развилка
],float)
def ortho(x):return (np.array(x)+.5)*[2/3,-2/3]+[643100,6599800]
a2=np.array([
 [1151,1224,3516,996], # развилка
 [1401, 565,3588,805], # северный поворот
 [1040,1143,3447,983], # юго-западная крыша
 [1101,1056,3466,959], # северо-восточная
 [1051,1024,3429,937], # малая на СЗ
 [1240,1547,3541,1086], # ось восточной дороги
 [970,1465,3481,1062], # западная
],float)
a3=np.array([
 [2419,3960,1232,629], # кружок у порта / развилка у мола
 [1546,4200,670,770], # оконечность мыса
 [1681,4499,800,951], # западный обрыв
 [2309,4583,1152,977], # ж.д.
 [2382,4547,1199,966], # мост
 [1620,5270,747,1443], # развилка на юго-западе
 [1871,5675,919,1674], # пересечение на юге
 [2012,5730,1007,1707], # к югу
 [2188,5664,1114,1676], # мост
 [2380,5100,1208,1290], # заводская дорога через реку
 [3048,5209,1650,1357], # перекресток на востоке
 [3421,4980,1893,1200], # Малла
],float)
def ew(x):return (np.array(x)+.5)*[4,-4]+[639000,6603500]
m1=fit(a1[:,:2],ortho(a1[:,2:]))
m2=fit(a2[:,:2],go(a2[:,2:],m1))
m3=fit(a3[:,:2],ew(a3[:,2:]))
med=np.array([[2335,4857],[2335,4690],[2353,4852]])
main=np.array([[1269,1158],[1458,1075],[1505,1368],[1457,1149],[1485,709],[1475,739],[1041,1221],[1195,1434]],float)
from scipy.spatial.distance import cdist,pdist
from shapely.geometry import Polygon
titles=['командный пункт','земляное укрытие 1','земляное укрытие 2','занятое помещение','похож на знак склада','север W','запад W','юг W']
tiny=['окружность батареи','рамка опорного пункта','знак 3E']
# Внешние границы с полями на планах. Не контуры сооружений.
outline=np.array([[907,108],[2255,108],[2255,1690],[907,1690]])
frame=np.array([[2250,4555],[2400,4555],[2400,4794],[2250,4794]])
arc=np.linspace(0,2*np.pi,180,endpoint=False)
circle=med[0]+163*np.stack([np.cos(arc),np.sin(arc)],axis=-1)
# Вершины однотипных незамкнутых дуг. Легенда однозначной расшифровки не даёт.
hooks=np.array([[1497,545],[1411,885],[1386,924],[1383,968],[1350,996],[1341,1048],[1290,1078],[1256,1269],[1298,1323],[1275,1370]])
pts=np.array([xy[k]for k in names])
def dists(q,m):
    ring=Polygon(go(q,m))
    return np.array([ring.distance(Point(p))for p in pts])
def gridtest(a,b,t,methods,exclude=()):
    models=[]
    for typ in methods:
        v=np.arange(len(a))
        for drop in ([],*([i]for i in v),*exclude):
            ids=np.setdiff1d(v,drop)
            m=fit(a[ids],b[ids],typ)
            delta=norm(go(a,m)-b)
            label=' '.join(str(i+1)for i in drop)
            models.append((m,[t,typ,label,*norm(m[:2]),rms(delta[ids]),delta.max(),*m.flatten()]))
    return models
def calc(save=True):
    setups=[('снимок',a1,ortho(a1[:,2:]),['sim','aff'],[[8,9]]),
            ('опорный пункт',a2,go(a2[:,2:],m1),['sim','scale'],[[2,3,4],[0,1,5,6]]),
            ('батарея',a3,ew(a3[:,2:]),['sim','aff'],[[0,11],[5,6,7,8,9,10,11],[0,1,2,3,4]])]
    M=[];Ties=[];Tmodels=[]
    for t,a,b,types,x in setups:
        mods=gridtest(a[:,:2],b,t,types,x)
        m=mods[0][0]
        M.append([i for i,row in mods])
        Tmodels+=[row for i,row in mods]
        d=norm(go(a[:,:2],m)-b)
        e=[norm(go(a[i,:2],mods[i+1][0])-b[i])for i in range(len(a))]
        for i,r in enumerate(a):Ties.append([t,i+1,*r,*b[i],d[i],e[i]])
        if save:print(t,'m/px',norm(m[0]),'rms max loo max',rms(d),d.max(),rms(np.array(e)),max(e))
    mods=[]
    for old in M[0]:
        mods.extend([mm for mm,r in gridtest(a2[:,:2],go(a2[:,2:],old),setups[1][0],*setups[1][3:])])
    sites=[]
    ds=[]
    for label,q,m,others,extent in [('опорный пункт',main,m2,mods,outline),('батарея',med,m3,M[2],circle)]:
        pos=go(q,m);alt=np.stack([go(q,x)for x in others])
        ds+=[cdist(pts,pos).min(axis=1),cdist(pts,alt.reshape(-1,2)).min(axis=1),dists(extent,m),np.min([dists(extent,z)for z in others],axis=0)]
        for t,p,l,a in zip(titles if label=='опорный пункт' else tiny,q,pos,np.moveaxis(alt,1,0)):
            r=norm(pts-l);j=r.argmin()
            sites.append([label,t,*p,*l,norm(a-l).max(),names[j],r[j],norm(l-school),*[norm(l-marks[k])for k in ('87','202','643')]])
        if save:
            print(label,len(others),'nearest (nom,min) sign then extent',np.min(ds[-4:],axis=1))
            for g in [N,L,S,['G']]:
                u=[names.index(k)for k in g]
                print(g[0],np.round([d[u].min() for d in ds[-4:]]),[round(ds[-4][u].max())])
    if save:
        print('Shift frame to point, distance between symbols',norm(go(med[1],m3)-go(main[0],m2)),norm(go(main[1],m2)-go(main[2],m2)))
        print('C',pdist(go(hooks,m2)).min(),'span',pdist(go(hooks,m2)).max(),pdist(go(hooks[1:],m2)).max(),'N',pdist(pts[:9]).min(),pdist(pts[:9]).max())
        print('Любые 9 из 10, максимум ближайшего интервала',max(pdist(np.delete(go(hooks,m2),i,axis=0)).min()for i in range(len(hooks))))
        out('sp-ties.csv',Ties,'layer id x y refx refy E_m N_m error_m leave_one_m')
        out('sp-models.csv',Tmodels,'layer model excluded px_m py_m rms_m worst_all_m xx xy yx yy E0 N0',nd=8)
        out('sp-key.csv',sites,'map name x y E_m N_m shift_m nearest_id min_m school_m mark87_m mark202_m mark643_m')
        out('sp-25.csv',[[k,*xy[k],*np.array(ds)[:,i]]for i,k in enumerate(names)],'id E_m N_m SP_m SP_min_m box_m box_min_m overview_m overview_min_m circle_m circle_min_m')
        out('sp-arcs.csv',[[i+1,*p,*go(p,m2)]for i,p in enumerate(hooks)],'id x y E_m N_m')
    return mods,M[2]
if __name__=='__main__':calc()
