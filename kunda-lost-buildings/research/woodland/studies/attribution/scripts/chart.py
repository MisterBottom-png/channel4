"""PG 71915b. Локальная привязка частей разных листов карты.
Обычный запуск работает по комплекту опор. С --figure дополнительно создаёт карту по TIFF NARA.
С --pick заново выделяет опоры через OpenCV 5.1.0, привязка от замороженных точек не зависит от версии OpenCV."""
from oj import *
import io,sys
from PIL import Image,ImageOps
URL='https://kaart.maaamet.ee/wms/ajalooline?service=WMS&version=1.1.1&request=GetMap&layers=nltopo_vanem_100T&styles=&srs=EPSG:3301&bbox=632000,6590000,648000,6606000&width=2000&height=2000&format=image/jpeg'
SREF='8e2c398aebd2b9831224a28f9c27365133eb7df99e8ad483af0f7cd55c7bbe66'
box={636:(4480,2920,7820,5730),642:(6990,1170,9170,3830),643:(300,1420,2080,3610),638:(6660,460,9320,1420)}
# По экрану кадра 643, угол западной части выреза, точка пересечения штриха и стрелки
symbol=np.array([450.,1227.])
def image(n):
    import requests
    if n=='ref':
        p=C/'ref100.jpg'
        if not p.exists():
            q=requests.get(URL,timeout=60)
            q.raise_for_status()
            assert hashlib.sha256(q.content).hexdigest()==SREF
            p.write_bytes(q.content)
        assert digest(p)==SREF
    else:
        p=C/f'baltic{n}.png'
        if not p.exists():
            r=next(k for k in dt('chart-sources')if k['roll']=='T1022-4035' and int(k['page'])==n)
            q=requests.get(r['url'],timeout=105)
            q.raise_for_status()
            assert hashlib.sha256(q.content).hexdigest()==r['sha256']
            Image.open(io.BytesIO(q.content)).crop(box[n]).save(p)
    return p
def to_ref(z):return (np.asarray(z)-[632000,6606000])/[8,-8]
def to_ee(z):return np.asarray(z)*[8,-8]+[632000,6606000]
def apply(m,x):return np.asarray(x)@m[:2]+m[2]
def inv(m,x):return (np.asarray(x)-m[2])@np.linalg.inv(m[:2])
def check_model(n):
    b=np.array([[float(r[k])for k in 'ref_px ref_py img_px img_py'.split()]for r in dt('chart-ties') if int(r['frame'])==n])
    z=to_ee(b[:,:2])
    h=np.c_[b[:,2:4],np.ones(len(b))]
    m=np.linalg.lstsq(h,z,rcond=None)[0]
    errs=[]
    for i,zz in enumerate(z):
        use=np.linalg.norm(z-zz,axis=1)>600
        assert np.linalg.matrix_rank(h[use])==3
        tt=np.linalg.lstsq(h[use],z[use],rcond=None)[0]
        errs.append(np.linalg.norm(h[i]@tt-zz))
    near=np.linalg.norm(z-xy['N3'],axis=1).min()
    scales=np.linalg.norm(m[:2],axis=1)
    summary=[n,len(b),*scales,np.sqrt(np.mean(np.square(errs))),np.max(errs),near,*m.ravel()]
    return m,summary
def oldmarks():
    return [[r['sheet'],r['mark'],to_ee((np.array([int(r['x_px']),int(r['y_px'])])-[float(t['tx']),float(t['ty'])])@np.linalg.inv(np.array([[float(t['a']),float(t['c'])],[float(t['b']),float(t['d'])]])))] for r in read(D/'rh24-43/data/marks.csv') for t in read(D/'rh24-43/data/fits.csv')if r['sheet']==t['map']]
def report():
    m,rows={},[]
    for n in [636,642,643]:
        m[n],z=check_model(n)
        rows.append(z)
    out('chart-fit.csv',rows,'frame n m_px_x m_px_y rms600_m max600_m nearest_N3_m a b c d tE tN',8)
    q=apply(m[643],symbol)
    print('Перекрестье',q.round(1))
    records=[]
    for k in names:
        z=xy[k]
        v=[k,*z]
        for n in [636,642]:
            p=inv(m[n],z)+box[n][:2]
            v.extend(p)
        v.extend([np.linalg.norm(z-q),*[np.linalg.norm(z-p)for no,code,p in oldmarks()if code=='7./532']])
        records.append(v)
    out('chart-pits.csv',records,'id E_m N_m x636_px y636_px x642_px y642_px to643_m to202_m to87_m')
    return m
def controls(m):
    # Отложенные фрагменты печатной основы. Окно 45 x 45 пикселей, поиск ±10 по каждой оси на сетке WMS.
    # Район моста, пересечений дорог и линий сетки, углов леса. Для цифр не используется ручная правка.
    import cv2 as cv
    cv.setNumThreads(1)
    a=cv.imread(str(image('ref')),0)
    rows=[]
    for n,t in m.items():
        b=cv.imread(str(image(n)),0)
        M=inv(t,np.array([[632008,6606000],[632000,6605992],[632000,6606000]]))
        M[:2]-=M[2]
        c=cv.warpAffine(b,M.T,(2000,2000),flags=cv.WARP_INVERSE_MAP|cv.INTER_LINEAR)
        pts=[(1010,965),(1070,973),(1118,923),(1025,1045),(1074,1046),(972,920),(1026,898),(1032,845),(1102,955),(1099,909),(951,989),(935,932),(1062,998),(955,835)] if n!=643 else [(1445,772),(1448,858),(1199,1018),(1376,1044),(1524,1049),(1267,731),(1363,737),(1607,816),(1501,947)]
        w,d=22,10
        fitted=np.array([[float(r['ref_px']),float(r['ref_py'])]for r in dt('chart-ties')if int(r['frame'])==n])
        for x,y in pts:
            v=c[y-w-d:y+w+1+d,x-w-d:x+w+1+d]
            q=a[y-w:y+w+1,x-w:x+w+1]
            s=cv.matchTemplate(v,q,cv.TM_CCOEFF_NORMED)
            _,hi,_,(P,R)=cv.minMaxLoc(s)
            gap=np.linalg.norm(fitted-[x,y],axis=1).min()
            rows.append([n,x,y,gap,P-d,R-d,round(hi,4),8*np.hypot(P-d,R-d),int(hi>=.4 and abs(P-d)<d and abs(R-d)<d and gap>46)])
    out('chart-control.csv',rows,'frame x y min_fit_distance_px dx_px dy_px max_cc offset_m usable')
def figure(m):
    import matplotlib.pyplot as plt
    from matplotlib.patches import Circle
    plt.rcParams.update({'font.family':'DejaVu Sans','axes.axisbelow':True})
    col='#132c3c'
    cr='#9c341a'
    f=plt.figure(figsize=(14,10),facecolor='#f9f7f1')
    f.text(.042,.939,'Оякюла на схеме береговой артиллерии',fontsize=25,weight='bold',color=col)
    f.text(.042,.892,'NARA  ·  T1022-4035  /  PG 71915b  ·  1944 год     |     Стрелка у Кунда и лесные выемки лежат в разных местах.',fontsize=13,color=col)
    def place(x,y,w,h,n,bounds,title):
        e0,e1,n0,n1=bounds
        a=f.add_axes([x,y,w,h])
        t=m[n]if n!='ref'else np.array([[8,0],[0,-8],[632000,6606000]])
        ww=1110
        hh=round(ww*(n1-n0)/(e1-e0))
        pp=inv(t,[[e0,n1],[e1,n1],[e0,n0]])
        t0=pp[0]
        mat=np.array([(pp[1]-t0)/ww,(pp[2]-t0)/hh,t0])
        b=Image.open(image(n)).convert('L')if n!='ref'else Image.open(image(n))
        a.imshow(b.transform((ww,hh),Image.Transform.AFFINE,mat.T.ravel(),Image.Resampling.BICUBIC),extent=(e0,e1,n0,n1),aspect='equal',cmap='gray')
        a.set_xlim(e0,e1);a.set_ylim(n0,n1)
        a.set_axis_off()
        a.set_title(title,loc='left',color=col,pad=9,weight='bold',fontsize=12)
        d=500 if e1-e0>2000 else 200
        X=e0+.06*(e1-e0)
        Y=n0+.07*(n1-n0)
        a.plot([X,X+d],[Y,Y],lw=6,color='white',solid_capstyle='butt')
        a.plot([X,X+d],[Y,Y],lw=3,color=col,solid_capstyle='butt')
        a.text(X+d*1.10,Y,f'{d} м',ha='left',va='center',color=col,fontsize=9,bbox=dict(facecolor='white',edgecolor='none',pad=1.8))
        return a
    bounds=(639830,641420,6597350,6598880)
    def label(a,x,y,s,c):
        a.text(x,y,s,color='white',fontsize=9,weight='bold',bbox=dict(facecolor=c,edgecolor='white',pad=2.3))
    def mark(a):
        for g,c in [(N,'#ee503e'),(L,'#2ea9d5'),(S,'#2c9277'),(['G'],'#9456e0')]:
            p=np.array([xy[k]for k in g])
            a.scatter(*p.T,s=18,ec='white',lw=.8,color=c)
            x,y=p.mean(0)
            dx,dy={N[0]:(155,104),L[0]:(-238,10),'A':(124,0),'G':(92,-60)}[g[0]]
            label(a,x+dx,y+dy,group(g[0]),c)
    a=place(.042,.402,.314,.412,636,bounds,'01    Кадр 636 без разметки')
    b=place(.37,.402,.314,.412,642,bounds,'02    Повторный кадр 642')
    mark(b)
    c=place(.7,.402,.262,.412,643,(641780,643560,6598380,6600560),'03    Стрелка у Кунда · 643')
    q=apply(m[643],symbol)
    c.add_patch(Circle(q,154,fill=False,color='#e3a124',lw=2.6))
    label(c,q[0]+229,q[1]+297,'Кунда',cr)
    a=place(.042,.072,.44,.255,'ref',(639310,643810,6597350,6599210+665),'04    Общая основа · Maa- ja Ruumiamet, 1∶100 000')
    a.scatter(*np.array([xy[k]for k in names]).T,s=8,color=cr)
    a.scatter(*q,s=53,color='#e3a124',ec='black')
    a.plot(*np.array([xy['N3'],q]).T,ls='--',lw=1.8,color=cr)
    label(a,*((q+xy['N3'])/2),f"{np.linalg.norm(q-xy['N3'])/1000:.2f} км".replace('.',','),cr)
    f.text(.508,.306,'Как читать сравнение',fontsize=15,weight='bold',color=col)
    for i,line in enumerate(['Показаны одни и те же дороги на двух кадрах одной карты.','Север вверху. Масштаб правой части мельче.','Жёлтый круг выделяет поперечную черту у стрелки.','Это ориентир на условном знаке, точка установки неизвестна.','При таком масштабе яма в 5 м заняла бы 0,05 мм.','Отсутствие её знака ничего не говорит о дате.']):
        f.text(.508,.269-i*.033,line,color=col,fontsize=11.4)
    f.text(.042,.023,'Сканы NARA, фонд RG 242. Подложка из WMS nltopo_vanem_100T. Ошибки и координаты приведены в таблицах chart-fit и chart-pits.',color=col,fontsize=10)
    f.savefig(F/'chart.jpg',dpi=166,pil_kwargs={'quality':94})
    plt.close(f)
if __name__=='__main__':
    if '--pick' in sys.argv:
        from chart_pick import ties,cv
        for n in [636,642,643]:ties(n)
    m=report()
    if '--figure' in sys.argv:
        controls(m)
        figure(m)
