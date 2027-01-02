"""Проверка 18 огневых точек, отмеченных на немецкой схеме Кунда. Все координаты — м в L-EST97."""
from oj import *
import sys
from itertools import combinations
from scipy.spatial.distance import cdist,pdist
from PIL import Image,ImageOps
from chart import oldmarks,symbol,check_model,apply
from may import sea_url
targets=np.array([[510,596],[474,607],[744,246],[707,251],[635,281],[507,185],[422,212],[501,651],[534,727],[572,741],[550,887],[457,1083],[380,948],[273,944],[232,849],[269,712],[359,600],[399,602]])
# Нумерация с кадра 1083. Это один из возможных вариантов согласования с перечнем 1141.
heavy=[1,2,9,11,12,14,15,16,17]
# Положение на вырезках для воспроизводимости. Столбцы 1 и 2 в кадре 1083 после уменьшения в 5 раз, обрезка начинается в (1200,400).
# 3 и 4 на вырезке из довоенной карты ew_25T, верхний левый угол (1300,300).
ties=np.array([
 [596,62,685,104],      # оконечность изогнутого мола
 [565,114,651,190],     # развилка молов
 [510,153,553,281],     # юго-западная часть складов, у развилки
 [255,198,120,385],     # устье ручья западнее реки
 [200,367,63,666],      # западный изгиб ручья
 [487,377,510,662],     # ж.д. мост через Кунда
 [487,532,501,904],     # дорога у ж.д. на подъёме
 [509,525,573,889],     # мост / пересечение канала реки с дорогой на восток
 [539,518,611,882],     # поворот дороги к порту
 [475,599,486,1000],    # ж.д. у подножия обрыва, южный поворот
 [403,599,369,996],     # пересечение дороги с просёлком западнее путей
 [438,690,450,1174],    # развилка в северной части города
 [377,786,346,1324],    # пересечение улиц в центре у площади
 [309,883,255,1478],    # развилка улиц к югу
 [264,985,211,1628],    # улица с запада у железной дороги к заводу
 [537,900,628,1436],    # восток заводской площадки, мост
],float)
desc=['Мол, внешний конец','Мол, развилка','Склады','Устье западного ручья','Изгиб западного ручья','Железнодорожный мост','Подъём, железная дорога','Дорога через реку','Дорога к порту','Подъём в город по железной дороге','Дороги западнее ж.д.','Северный перекрёсток','В центре','Южное разветвление','Проезд к заводской ветке','Мост в районе завода']
school=np.array([643224.72,6598880.77])
range10=np.array([642910.71,6598873.6])
def src(x):return np.array(x)*5+[1200,400]
def ref(x):return (np.array(x)+[1300.5,300.5])*[2,-2]+[640000,6602000]
def pv(x):return (np.array(x)-[640000,6602000])/[2,-2]-.5
X=src(ties[:,:2])
Y=ref(ties[:,2:])
P=src(targets)
def fit(ids,kind='affine'):
    a=X[list(ids)];b=Y[list(ids)]
    if kind=='affine':
        m=np.linalg.lstsq(np.c_[a,np.ones(len(a))],b,rcond=None)[0]
    else:
        z=(a[:,0]-1j*a[:,1]);w=b[:,0]+1j*b[:,1]
        s,t=np.linalg.lstsq(np.c_[z,np.ones(len(z))],w,rcond=None)[0]
        m=np.array([[s.real,s.imag],[s.imag,-s.real],[t.real,t.imag]])
    return m
def go(x,m):return np.asarray(x)@m[:2]+m[2]
def inv(x,m):return (np.asarray(x)-m[2])@np.linalg.inv(m[:2])
def norm(p):return np.linalg.norm(p,axis=-1)
def run(w=True):
    ids=np.arange(len(ties))
    mat=fit(ids)
    q=go(P,mat)
    models=[];Table=[];R=[];Z=[]
    for kind in ['affine','similarity']:
        for keep in [ids,ids[:12],ids[3:],np.setdiff1d(ids,[3,4,10,15])]:
            m=fit(keep,kind)
            rem=norm(go(X,m)-Y)
            loo=np.array([norm(go(X[i],fit(np.setdiff1d(keep,i),kind))-Y[i])for i in ids])
            mods=[fit(np.setdiff1d(keep,i),kind)for i in keep]
            models.extend([m,*mods])
            Table.append([kind,' '.join(str(i+1)for i in keep),*norm(m[:2]),np.sqrt((rem[keep]**2).mean()),np.sqrt((loo[keep]**2).mean()),loo.max(),cdist(go(P,m),np.array(list(xy.values()))).min(),*m.flatten()])
            if len(keep)==len(ids):R+=[rem,loo]
    alt=np.stack([go(P,m)for m in models])
    # Все пары пункты/ямы, без выбора совпадений заранее.
    meas=cdist(q,np.array([xy[k]for k in names]))
    vals=np.stack([cdist(t,np.array([xy[k]for k in names]))for t in alt])
    if w:
        out('port-fit.csv',Table,'model ties m_px_x m_px_y rms_m loo_rms_m check_max_m minimum_distance_m ee en ne nn E0 N0',nd=8)
        out('port-ties.csv',[[i+1,desc[i],*X[i],*Y[i],*[r[i]for r in R]]for i in ids],'id Привязка px py E_m N_m affine_m loo_aff_m sim_m loo_sim_m')
        rows=[]
        for i,p in enumerate(q):
            rows.append([i+1,'sMG'if i+1 in heavy else 'lMG',*P[i],*p,norm(alt[:,i]-p).max(),names[meas[i].argmin()],meas[i].min(),vals[:,i].min(),norm(p-school)])
        out('port.csv',rows,'number weapon_if_same_list x_px y_px E_m N_m model_shift_max_m nearest_id nominal_m min_all_m school_m')
        b=[z for _,lab,z in oldmarks()if lab=='7./532']
        v=apply(check_model(643)[0],symbol)
        out('port-sites.csv',[[k,*xy[k],meas[:,i].min(),vals[:,:,i].min(),*[norm(xy[k]-p)for p in (school,range10,*b,v)]]for i,k in enumerate(names)],'id E_m N_m nearest_1942_m min_all_m school_m range2010_m mark202_m mark87_m mark643_m')
        print('Школа до знаков 202,87,643:',norm(np.array([*b,v])-school).round(2))
        print('Разброс, м. Варианты',len(alt),'До ям',meas.min(),vals.min(),'Диаметры',pdist(q).max(),min(pdist(t).max()for t in alt),pdist([xy[k]for k in N+L]).max())
    return q,alt,mat
refurl=sea_url.split('bbox')[0]+'bbox=640000,6597000,645000,6602000&width=2500&height=2500'
def obtain(name):
    import requests
    d=next(x for x in dt('scans')if x['roll']=='T315-1604'and x['page']=='1083')
    files={'plan1942.tif':(d['url'],d['sha256']),'p42ew_25T.png':(refurl,'939091f80441a3019a412b1393c4f8c979f15c6a44658e345eb6330fbfdb35fb'),'former-bay.png':(sea_url,'fa66f2aafa5c3d5e8698dda77d5be6674506f09dbf373b3684c6ab7c39b79891')}
    p=W/'catalog'/name;url,h=files[name]
    if not p.exists():
        p.parent.mkdir(parents=True,exist_ok=True)
        b=requests.get(url,timeout=140);b.raise_for_status()
        assert hashlib.sha256(b.content).hexdigest()==h
        p.write_bytes(b.content)
    assert digest(p)==h
    return Image.open(p)
if __name__=='__main__':run()
