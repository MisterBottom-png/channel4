"""Ориентиры, названные в разведданных августа 1941. Символы города/деревни не являются позициями."""
from oj import *
from PIL import Image,ImageOps
import sys,requests,io
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle
from matplotlib.lines import Line2D
# Экранные ориентиры, EW50, после выреза. См. notes в отчёте.
marks={'У Тоолсе':(130,382),'Кунда':(461,371),'Лонтова':(658,179),'Сибери':(680,703)}
def getimg():
    f=W/'scans/T312-1579_0295_2400raw.jpg'
    if f.exists():return Image.open(f)
    u='https://catalog.archives.gov/medialz/dc-metro/rg-242/12007587/T312-1579/T312-1579-0295.jpg'
    b=requests.get(u,timeout=60);b.raise_for_status()
    assert hashlib.sha256(b.content).hexdigest()=='60646718a6e6d378224c04f4c6eb7721b9f213fbd3a1a443d23fba90f5772e8b'
    a=Image.open(io.BytesIO(b.content))
    a.thumbnail((2400,2400))
    st=io.BytesIO()
    a.convert('L').save(st,format='JPEG',quality=95)
    return Image.open(st)
def run():
    base=(D/'113-690/docs/ew_50T.jpg')
    assert digest(base)=='8e16c6dc79d67d447b4ef3c53bf6db8951400048d860c033ef6b4811c521ae95'
    en=np.array([632000,6606000])+np.array([915,614])*[8,-8]
    ref={name:en+np.array(p)*[8,-8] for name,p in marks.items()}
    dst=[[k,*[np.linalg.norm(loc-p) for loc in ref.values()]]for k,p in xy.items()]
    out('radio.csv',dst,['id']+list(ref),0)
    z=np.array([r[1:]for r in dst])
    print(ref,z.min(0).round(),z.max(0).round())
    if '--figure'not in sys.argv:return
    img=Image.open(base).crop((915,614,1790,1463))
    navy='#122635';ink='#103547';gray='#455a61'
    fig=plt.figure(figsize=(14,8.2))
    fig.text(.040,.925,'7 августа 1941 года   /   Советские части до захвата переправы',size=19,weight='bold',color=navy)
    fig.text(.041,.867,'Слева немецкая запись советских радиограмм. На карте отмечены географические ориентиры. Точных позиций частей в тексте нет.',size=11,color=ink)
    a=fig.add_axes((.043,.481,.440,.337))
    sub=getimg().crop((180,1497,1272,1970))
    a.imshow(ImageOps.autocontrast(sub,(1,1)),vmin=0,vmax=255,cmap='gray')
    a.axis('off')
    fig.text(.045,.427,'03:11  ·  Пункт 2',size=14,weight='bold',color=navy)
    fig.text(.045,.365,'Части 11-й дивизии в районе Кунда, Сибери.\n118-я дивизия у Сибери и восточнее реки Кунда.',linespacing=1.45,size=12,color=navy)
    fig.text(.045,.290,'16:49  ·  Пункт 3',size=14,weight='bold',color=navy)
    fig.text(.045,.199,'От 8-й армии 118-й дивизии. Упомянут железнодорожный\nмост через Кунду. Через Тоолсе западнее города\nпроходит шоссе. Путать эти переправы нельзя.',linespacing=1.45,size=12,color=navy)
    fig.text(.045,.115,'NARA · T312-1579, 295  /  000287 · фрагмент, контраст усилен\nКарта 1∶50 000 · EW 50T · Maa- ja Ruumiamet, 8 м на пиксель',linespacing=1.5,size=10,color=gray)
    b=fig.add_axes((.51,.123,.456,.697));b.imshow(img);b.axis('off')
    for k in names:
        x,y=(xy[k]-en)/[8,-8]
        b.scatter(x,y,s=16,facecolor='#00746f',edgecolor='white',linewidth=.45,zorder=3)
    for k,(x,y) in marks.items():
        b.plot(x,y,'+',color='#A5351B',markersize=13,mew=2.2)
        b.annotate(k,(x,y),xytext=((-45,12)if k!='У Тоолсе' else (-49,-29)),textcoords='offset points',color='#8c2813',size=11,bbox=dict(facecolor='white',alpha=.91,edgecolor='none'))
    b.annotate('25 ям',(157,337),xytext=(255,197),color='#006057',size=13,weight='bold',arrowprops=dict(arrowstyle='->',color='#006057',lw=1.6),bbox=dict(facecolor='white',alpha=.93,edgecolor='none'))
    b.plot([40,165],[801,801],'-',lw=4,color=navy)
    b.text(40,774,'1 км',color=navy,size=11,bbox=dict(facecolor='white',alpha=.89,edgecolor='none'))
    fig.text(.567,.063,'Кресты обозначают ориентиры. Места размещения людей неизвестны.',fontsize=10,color=gray)
    fig.savefig(F/'radio.jpg',dpi=151,pil_kwargs={'quality':91})
if __name__=='__main__':run()
