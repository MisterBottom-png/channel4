"""Положение Оякюла и Пааскюла. Совмещение листа 1944 с эстонской основой. Сетка 8 м."""
from oj import *
import sys
import requests
from PIL import Image
SRC='https://www.ra.ee/fcgi-bin/iipsrv.fcgi?FIF=/mnt/uuskasutus/eaa/eaa2072/010/0000382/eaa2072_010_0000382_00001_kk.tif&RGN=0.24,0.3,0.34,0.3&WID=2634&CVT=jpeg'
fp=W/'catalog/r44K.jpg'
def datafile():
    if not fp.exists():
        fp.parent.mkdir(exist_ok=True,parents=True)
        a=requests.get(SRC,timeout=60)
        a.raise_for_status()
        assert a.content[:2]==b'\xff\xd8'
        fp.write_bytes(a.content)
    assert Image.open(fp).size==(2634,3217)
def regen():
    import cv2 as cv
    cv.setNumThreads(1)
    sift=cv.SIFT_create(nfeatures=5800,contrastThreshold=.015)
    ref=cv.imread(str(D/'113-690/docs/ew_50T.jpg'),0)
    tar=cv.imread(str(fp),0)
    ka,da=sift.detectAndCompute(ref[490:1640,305:1660],None)
    kb,db=sift.detectAndCompute(cv.resize(tar,None,fx=.56,fy=.56,interpolation=cv.INTER_AREA),None)
    matches=cv.FlannBasedMatcher(dict(algorithm=1,trees=5),dict(checks=45)).knnMatch(da,db,k=2)
    a=np.array([list(np.array(ka[m.queryIdx].pt)+[305,490])+list(np.array(kb[m.trainIdx].pt)/.56)for m,n in matches if m.distance<.69*n.distance])
    model,st=cv.estimateAffine2D(a[:,:2].copy(),a[:,2:].copy(),ransacReprojThreshold=11)
    a=a[st.ravel()>0]
    _,i=np.unique(a[:,:2]//68,axis=0,return_index=True)
    out(W/'auto-ties.csv',a[i],'ref_x ref_y EAA_x EAA_y',3)
def H(x):
    return np.column_stack((x,np.ones(len(x))))
def align():
    a=np.loadtxt(T/'eaa-ties.csv',delimiter=',',skiprows=1)
    source=a[:,:2]*[8,-8]+[632000,6606000]
    target=a[:,2:]
    def fit(ix):
        return np.linalg.lstsq(H(target[ix]),source[ix],rcond=None)[0]
    mask=np.ones(len(source),dtype=bool)
    M=fit(mask)
    inv=np.linalg.inv(np.column_stack((M,[0,0,1])))[:,:2]
    errors=np.array([np.linalg.norm(np.r_[t,1]@fit(np.arange(len(source))!=j)-s)for j,(s,t)in enumerate(zip(source,target))])
    print('Проверка опор',len(a),np.median(errors),np.sqrt(np.mean(errors**2)),errors.max())
    print('Ближайшая к N3',np.min(np.linalg.norm(source-xy['N3'],axis=1)))
    out('eaa-residuals.csv',np.c_[source,errors],'E N loo_m',2)
    # Отсчёты взяты по узлам дорог и строениям, без интерпретации как фактический КП.
    marks={'Пааскюла · западный двор':[1246,2037],'Пааскюла · дорога у восточной усадьбы':[1454,1992],
        'Оякюла · перекрёсток':[1895,1918],'Изгиб шоссе у Тоолсе':[1746,1474],
        'Кивикюла · у школы':[1609,1609],'Кунда · южная развилка':[2256,1854]}
    loc={k:np.r_[p,1]@M for k,p in marks.items()}
    for k,p in loc.items(): print(k,p.round(0),'м от',round(min(np.linalg.norm(q-p)for q in xy.values())),round(max(np.linalg.norm(q-p)for q in xy.values())))
    obj={k:np.r_[p,1]@inv for k,p in xy.items()}
    out('eaa-locations.csv',[[k,*marks[k],*p]for k,p in loc.items()],'точка x_карты y_карты E N',2)
    loc["Тоолсе · отметка ESAP LV-0220"]=np.array([637920.96,6601690.71])
    out('eaa-distances.csv',[[k,*obj[k],*[np.linalg.norm(p-q)for q in loc.values()]]for k,p in xy.items()],['id','px','py']+list(loc),2)
    return M,inv,obj,marks
def figure():
    import matplotlib.pyplot as plt
    im=Image.open(fp)
    m,inv,obj,marks=align()
    fig,ax=plt.subplots(1,2,figsize=(14,7.4),gridspec_kw={'width_ratios':[1.45,1]})
    for j,w in enumerate(ax):
        w.imshow(im)
        for k,pos in obj.items():
            color='#005784' if k in N else '#008479'if k in L else '#af3540'if k in S else '#6b289a'
            w.scatter(*pos,s=[22,69][j],c=color,edgecolor='white',linewidth=[.5,1.1][j],zorder=4)
        w.set_xticks([]);w.set_yticks([])
        for spine in w.spines.values():spine.set_visible(False)
    a,b=ax
    a.set_xlim(1030,2410);a.set_ylim(2260,1170)
    b.set_xlim(1665,2098);b.set_ylim(1701,1327)
    a.set_title('Донесения 8 августа 1941 года',loc='left',size=15,weight='bold',pad=10)
    b.set_title('Оба участка крупнее',loc='left',size=15,weight='bold',pad=10)
    box=dict(boxstyle='round,pad=.32',fc='white',ec='none',alpha=.94)
    def mark(ob,key,label,labpos,co='#283840'):
        ob.annotate(label,xy=key,xytext=labpos,fontsize=11.2,fontweight='bold',color=co,ha='left',va='center',bbox=box,
          arrowprops=dict(color=co,lw=1.6,arrowstyle='-',shrinkB=3),zorder=5)
    pts=list(marks.values())
    mark(a,pts[0],'Пааскюла',(1100,2152))
    mark(a,pts[2],'Оякюла',(1812,2114))
    mark(a,pts[5],'Кунда',(2182,2028))
    mark(a,obj['L4'],'Места ям',(1402,1269))
    mark(b,obj['N1'],'N',(1700,1380),'#005784')
    mark(b,obj['L5'],'L',(1863,1380),'#008479')
    mark(b,obj['E'],'A–F',(1982,1548),'#af3540')
    mark(b,obj['G'],'G',(1996,1656),'#6b289a')
    for w,x,y,d in ((a,2055,2202,1000),(b,1698,1677,250)):
        length=d*np.linalg.norm(inv[0])
        w.plot([x,x+length],[y,y],lw=6,color='white',solid_capstyle='butt')
        w.plot([x,x+length],[y,y],lw=3,color='#25343d',solid_capstyle='butt')
        w.text(x+length/2,y-0.21*length,'1 км' if d==1000 else '250 м',ha='center',va='center',size=9,weight='bold',bbox=box)
    fig.subplots_adjust(left=.025,right=.975,bottom=.18,top=.89,wspace=.06)
    fig.text(.025,.111,'Перекрёстки и дворы помогают различить деревни. Точное здание штаба неизвестно. Здесь нет отметок отдельных ям масштаба 3–10 м.',size=11,weight='bold')
    fig.text(.025,.06,'Rahvusarhiiv  ·  EAA.2072.10.382, л. 1  ·  издание 1944 года, 1∶50 000  ·  точки нанесены по современной съёмке  ·  складка портит часть изображения.',size=10)
    fig.savefig(F/'paaskyla.jpg',dpi=151)
    plt.close(fig)
    from matplotlib.patches import Circle
    fig,ax=plt.subplots(1,2,figsize=(12,5.6))
    for j,w in enumerate(ax):
        w.imshow(im)
        w.set_xlim(1629,2119);w.set_ylim(1732,1320)
        w.set_axis_off()
        w.set_title(['EAA.2072.10.382  ·  л. 1  ·  1944','Современные центры  ·  круги 42 м'][j],loc='left',size=13,fontweight='bold')
        if j:
            for k,pos in obj.items():
                col='#005784' if k in N else '#008479'if k in L else '#af3540'if k in S else '#6b289a'
                w.add_patch(Circle(pos,42*np.linalg.norm(inv[0]),facecolor='none',edgecolor=col,lw=1))
                w.scatter(*pos,s=13,facecolor=col,edgecolor='white',linewidth=.45)
    fig.subplots_adjust(bottom=.15,top=.89,wspace=.028,left=.022,right=.978)
    fig.text(.028,.07,'Одинаковый масштаб. Круг показывает максимум ошибки исключения одной опоры, без систематической ошибки основы.',size=10)
    fig.savefig(F/'paaskyla-pair.jpg',dpi=151)
    plt.close(fig)
if __name__=='__main__':
    datafile()
    if 'match' in sys.argv:regen()
    figure()
