"""NARA T1022-2626, планы и привязка. land_get.py 'kundaplan214642|stp-wideew_50T|stp-of1994'."""
from strongpoint import *
from PIL import Image,ImageOps
from shore import nara
import matplotlib.pyplot as plt
from matplotlib import patheffects as pe
from matplotlib.lines import Line2D
import requests
ink='#123844';rust='#aa3b0d';teal='#006b65';violet='#6c3d89';paper='#f7f5ed'
def full():
    d=next(x for x in dt('scans')if x['roll']=='T1022-2626' and x['page']=='525')
    dest=W/'land'/'scan525full.tif'
    if not dest.is_file():
        c=requests.get(d['url'],timeout=150);c.raise_for_status()
        assert hashlib.sha256(c.content).hexdigest()==d['sha256']
        dest.write_bytes(c.content)
    assert digest(dest)==d['sha256']
    return Image.open(dest).convert('L')
def layer(a,im,box,fac=1.,b=(1,.15),alpha=1):
    x,y,x2,y2=np.array(box)*fac
    q=ImageOps.autocontrast(im.convert('L').crop((x,y,x2,y2)),cutoff=b)
    a.imshow(q,extent=(x/fac,x2/fac,y2/fac,y/fac),cmap='gray',vmin=0,vmax=255,alpha=alpha)
    a.set(xlim=(x/fac,x2/fac),ylim=(y2/fac,y/fac))
    a.axis('off')
def note(a,x,y,w,c=ink,sz=10):
    a.text(x,y,w,va='center',ha='center',weight='bold',size=sz,color=c,
           path_effects=[pe.withStroke(linewidth=2.8,foreground='white')])
def frame0(a,q,c):
    a.fill(*q.T,color=c,alpha=.11)
    a.plot(*np.vstack([q,q[0]]).T,color=c,lw=2)
def paint():
    r=full()
    k=Image.open(W/'land'/'kundaplan214642.jpg')
    f=plt.figure(figsize=(13,15),facecolor=paper)
    def title(x,y,a,b='',w=14):
        f.text(x,y,a,size=w,weight='bold',color=ink,va='top')
        if b:f.text(x,y-(.034 if w>20 else .025),b,size=10.4,color='#2b5360',va='top',linespacing=1.36)
    title(.037,.976,'Где был опорный пункт 7-й батареи', 'Кунда   /   май 1944 года     •     Схема к письму от 7 мая. Снимок от 25 июля 1951 года служит для привязки.',24)
    title(.038,.91,'01   План 1∶1 000','Буквой W показаны три сменные позиции.\nНадпись у дороги ведёт в порт.')
    title(.389,.91,'02   Те же дороги через семь лет','Кружки отмечают опоры расчёта на плане и снимке.\nРомбы обозначают расчётные места двух укрытий.')
    title(.757,.91,'03   Условные знаки','Даны для всех листов\nна схеме Азери, кадр 528.')
    a=f.add_axes([.036,.542,.336,.31]);layer(a,r,(907,126,2070,1647),4.1)
    b=f.add_axes([.378,.542,.36,.31]);layer(b,k,(3335,740,3677,1159),1,(.2,.25))
    for j in [0,1,2,3,4,5,6]:
        for ax,v in [(a,a2[j,:2]),(b,a2[j,2:])]:
            ax.scatter(*v,s=83,facecolor='none',edgecolor=teal,lw=1.9)
            note(ax,v[0]+(42 if ax is a else 13),v[1]-(20 if ax is a else 7),str(j+1),teal,8)
    for ax,v in [(a,main[1:3]),(b,inv(go(main[1:3],m2),m1))]:
        for p in v:ax.scatter(*p,s=110,marker='D',edgecolor=rust,lw=2.3,facecolor='none')
    a=f.add_axes([.751,.648,.216,.204]);layer(a,nara('T1022-2626',528),(1800,738,2221,1198))
    f.text(.758,.627,'Шахматный квадрат — КП.\nТёмный квадрат — земляное\nукрытие (Erdbunker).\nНаполовину закрашенный —\nукрытие для боеприпасов.',size=10.8,color=ink,linespacing=1.4,va='top')
    title(.038,.512,'04   Обзорная схема 1∶50 000','Круг охватывает территорию трёх орудий.\nПунктирная рамка расположена севернее.')
    title(.39,.512,'05   Расстояние до Оякюла','Зелёная рамка — весь правый план с полями. Красный круг перенесён с левой схемы.\nЦветные точки на западе — центры всех 25 выемок.')
    a=f.add_axes([.035,.119,.335,.325]);layer(a,r,(1790,3960,2860,5190))
    frame0(a,circle,rust);frame0(a,frame,teal)
    a=f.add_axes([.388,.119,.575,.325])
    world=Image.open(W/'land'/'stp-wideew_50T.png').convert('L')
    layer(a,world,(218,625,1505,1464),alpha=.63)
    px=lambda q:(q-[639000,6603500])/[4,-4]-.5
    frame0(a,px(go(circle,m3)),rust);frame0(a,px(go(outline,m2)),teal)
    for g,c in [(N,'#6b24a3'),(L,'#075eac'),(S,'#961046'),(['G'],'#125730')]:
        u=px(np.stack([xy[k]for k in g]))
        a.scatter(*u.T,color=c,s=29,edgecolor='white',linewidth=.65)
    for x,y,t,c in [(330,1230,'N, L',ink),(639,1345,'A–F и G',ink),(1004,1153,'Три орудия',rust),(1027,1010,'План 7./532',teal)]:
        note(a,x,y,t,c,10)
    p=px(np.array([xy['A'],go(main[6],m2)]))
    a.plot(*p.T,lw=1.7,color=ink,ls='--');note(a,*p.mean(0),'3,03 км')
    a.plot([321,571],[683]*2,color=ink,lw=3);note(a,446,653,'1 км')
    f.text(.04,.09,'Указание на схеме не удостоверяет постройку каждого сооружения.',size=13.7,color=ink,weight='bold')
    f.text(.04,.064,'Средняя квадратическая ошибка на опорах плана — 17 м, обзорной схемы — 74 м. Западнее города могли находиться\nи другие части. Эта привязка проверяет только один документ. Фон справа внизу — довоенная карта Эстонии.',size=11,color=ink,linespacing=1.38)
    f.text(.04,.023,'NARA, T1022-2626, 524–525 и 528     /     Maa- ja Ruumiamet, T-8176, of1994-2000_2k, ew_50T     /     Оякюла',size=9.6,color=ink)
    f.savefig(F/'strongpoint.jpg',dpi=180,pil_kwargs={'quality':91,'optimize':True})
if __name__=='__main__':paint()
