"""Дополнительные иллюстрации для проверок майских приказов. Нужен Интернет для двух кадров NARA."""
import may
from oj import *
from PIL import Image,ImageOps
import io,requests,matplotlib.pyplot as plt
from matplotlib.patches import Rectangle
from matplotlib import patheffects as pe
from shapely.geometry import LineString
ink='#102f37'; paper='#f8f6f0'; terra='#b53d19'
pal=['#183eae','#ca4e12','#00654d','#ae1240']
def nara(roll,page):
    a=next(r for r in dt('scans')if r['roll']==roll and int(r['page'])==page)
    dest=W/'scans'/f'{roll}_{page:04d}_2400raw.jpg'
    if not dest.exists():
        dest.parent.mkdir(parents=True,exist_ok=True)
        b=requests.get(a['url'],timeout=90).content
        assert hashlib.sha256(b).hexdigest()==a['sha256']
        with Image.open(io.BytesIO(b))as im:
            im.thumbnail((2400,2400))
            im.convert('L').save(dest,quality=95)
    return Image.open(dest)
def clip(a,im,box):
    a.imshow(ImageOps.autocontrast(im.convert('L').crop(box),cutoff=(1,1)),vmin=0,vmax=255,cmap='gray')
    a.axis('off')
def title(fig,x,y,t,text,size=13):
    fig.text(x,y,t,size=size,color=ink,weight='bold',va='top')
    fig.text(x,y-.025,text,size=10,color='#3c5762',va='top',linespacing=1.36)
def chart():
    may.calc()
    M=may.h[85];sr=LineString(may.apply(may.coast85,M))
    b=(4450,2120,4880,2570)
    bg=Image.open(D/'may-1944/maps/T312-1627_0085_0.jpg')
    fig=plt.figure(figsize=(12,13.2),facecolor=paper)
    title(fig,.04,.975,'Два километра от берега Кунда','Немецкие документы мая 1944 года. Линию на правом фрагменте мы рассчитали по береговой черте на той же карте.',23)
    for i in [0,1]:
        a=fig.add_axes([.04+.47*i,.49,.45,.421])
        clip(a,bg,b)
        if i:
            a.set_xlim(0,b[2]-b[0]);a.set_ylim(b[3]-b[1],0)
            for w,l,c in [(0,sr,ink),(2000,sr,terra)]:
                q=may.inv(np.array(l.buffer(w,quad_segs=96).exterior.coords if w else l.coords),M)-b[:2]
                line,=a.plot(*q.T,c=c,lw=2.3)
                line.set_path_effects([pe.Stroke(linewidth=4,foreground='white'),pe.Normal()])
            for ks,name,where,c in zip([N+L,S+['G']],['N и L','A–F и G'],[(39,247),(365,421)],['#183eae','#00654d']):
                coords=may.inv([xy[k]for k in ks],M)-b[:2]
                a.scatter(*coords.T,facecolor=c,edgecolor='white',s=24,lw=.62,zorder=3)
                a.annotate(name,coords.mean(axis=0),xytext=where,color='white',weight='bold',ha='center',bbox=dict(facecolor=c,edgecolor='none',pad=4),arrowprops=dict(arrowstyle='->',lw=1.6,color=c))
            for lab,pt,c in [('2 км',(89,403),terra),('Берег',(306,84),ink)]:
                a.text(*pt,lab,size=11,weight='bold',ha='center',color='white',bbox=dict(facecolor=c,edgecolor='none',pad=3))
        else:
            a.text(12,421,'NARA · T312-1627 · 85',color=ink,bbox=dict(facecolor='white',edgecolor='none',pad=2))
        a.plot([16,16+500/np.linalg.norm(M[0,:2])],[40,40],color=ink,lw=3)
        a.text(17,34,'500 м',color=ink,bbox=dict(facecolor='white',edgecolor='none',pad=2))
    fig.text(.04,.465,'На трёх картах все N и L внутри полосы. Яма A ближе всего к границе с наружной стороны. На этой схеме запас всего 23 м.',color=ink,size=10)
    title(fig,.04,.429,'11 мая  ·  Что должны вывести','Чувствительные склады частей сухопутного фронта\nдолжны покинуть полосу к 20 мая.')
    title(fig,.513,.429,'12 мая  ·  Что разрешено','Военным разрешена заготовка древесины для укреплений\nв пределах этой полосы. Для опорных пунктов нужны запасы.')
    clip(fig.add_axes([.04,.221,.442,.128]),Image.open(D/'113-690/docs/T314-1018_0175_2320.jpg'),(238,1690,1255,1929))
    clip(fig.add_axes([.513,.209,.442,.143]),nara('T312-1624',814),(229,1116,1218,1434))
    fig.text(.04,.194,'T314-1018 · 175 / 000171 · V, п. 6',size=10,color=ink)
    fig.text(.513,.194,'T312-1624 · 814 / 000808 · № 958/44, II–III',size=10,color=ink)
    fig.add_artist(Rectangle((.04,.045),.92,.114,facecolor=ink,transform=fig.transFigure))
    fig.text(.062,.12,'Граница не определяет, кто копал',size=16,color='white',weight='bold')
    fig.text(.062,.076,'Оба приказа могли действовать одновременно. Нет подтверждения исполнения в этих кварталах.\nРазмеры и условные знаки карты не позволяют увидеть отдельные ямы.',size=11,color='white',linespacing=1.45)
    fig.savefig(F/'shore.jpg',dpi=151,pil_kwargs={'quality':90});plt.close(fig)
def docs():
    fig=plt.figure(figsize=(11,12.7),facecolor=paper)
    title(fig,.04,.975,'Что именно было в Оякюла','Материалы полевого командования. Числа после косой черты — показания счётчика микрофильма.',21)
    title(fig,.04,.888,'2 мая  ·  17:50','285-я охранная дивизия доложила о прибытии полка. В перечне 1-я рота стоит у Оякюла, штаб I батальона — станция Ару.')
    clip(fig.add_axes([.04,.492,.92,.343]),nara('T314-1019',190),(198,814,1290,1369))
    fig.text(.04,.471,'NARA · T314-1019 · 190 / 000185',size=10,color=ink)
    title(fig,.04,.432,'6 апреля  ·  Береговая артиллерия Кунда','В записке к визиту адмирала критикуют проживание в вагонах. Ниже идут предложения по устройству позиций.')
    clip(fig.add_axes([.04,.09,.92,.29]),nara('T312-1628',108),(421,710,1548,1098))
    fig.text(.04,.065,'NARA · T312-1628 · 108 / 000102, фрагмент раздела «Vorschlag». Дата на предыдущем листе.',size=10,color=ink)
    fig.text(.04,.027,'Присутствие части в деревне и намерение обустроить позиции сами по себе не датируют лесные ямы.',size=11,color=ink,weight='bold')
    fig.savefig(F/'arrival.jpg',dpi=147,pil_kwargs={'quality':90});plt.close(fig)
if __name__=='__main__':chart();docs()
