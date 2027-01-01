"""Проверка районной карты NARA T312-1630 №868. Только для различения километров."""
from oj import *
from PIL import Image,ImageOps
from chart import inv,apply
import io,requests,sys
# Центры нанесённых на карту фигур, не запасы или позиции. Пиксели в вырезе.
marks={'цифра 2':[471,484],'6 / 12.3':[216,226],'17.3 восток':[1025,349],'17.3 юг':[668,691]}
area=dict(порт=[906,236,900,232],Летипеа=[1053,87,1074,42],Тоолсе=[721,205,667,202],Карепа=[577,150,505,149],
          Пехка=[436,380,318,419],Селья=[582,380,517,403],Андья=[720,552,683,610],
          мыза=[885,421,880,446],Оякюла=[735,408,710,463],Варангу=[454,461,334,502])
# Сельские точки с разной степенью генерализации. Взяты на глаз в обоих растрах. Точность ограничена.
src='https://catalog.archives.gov/medialz/dc-metro/rg-242/12007587/T312-1630/T312-1630-0868.jpg'
swms='https://kaart.maaamet.ee/wms/ajalooline?service=WMS&version=1.1.1&request=GetMap&layers=ew_200T&styles=&srs=EPSG:3301&bbox=620000,6580000,660000,6612000&width=2000&height=1600&format=image/jpeg'
sigs=['040631e6aaf1ad5295647fd111c783a1d5143a56b2b1dcde73813a4acf295bc1','017292f1052b174e0460574f6e58387b30c7ff917e1c5a4a2c49a7425b1df756']
def mapdata():
    for src0,fn,sg in [(src,W/'snap/gfpmap.png',sigs[0]),(swms,W/'catalog/refmapew_200T.jpg',sigs[1])]:
        if fn.is_file():continue
        fn.parent.mkdir(exist_ok=True,parents=True)
        resp=requests.get(src0,timeout=90);resp.raise_for_status()
        assert hashlib.sha256(resp.content).hexdigest()==sg
        if fn.suffix=='.jpg':fn.write_bytes(resp.content)
        else:
            a=Image.open(io.BytesIO(resp.content));u,v=a.size
            a.crop((int(.275*u),0,int(.67*u),int(.36*v))).convert('L').save(fn)
    a=Image.open(W/'snap/gfpmap.png').crop((1740,980,2840,1780))
    return np.array(ImageOps.autocontrast(a,cutoff=(1,1)))
def run():
    z=np.array(list(area.values()))
    px=z[:,:2]
    en=[620000,6612000]+(z[:,2:]+[300,320])*[20,-20]
    sel=np.arange(len(px))
    def fit(ix):
        return np.linalg.lstsq(np.c_[px,np.ones(len(px))][ix],en[ix],rcond=None)[0]
    m=fit(sel)
    alt=[fit(sel[sel!=i])for i in sel]
    err=np.array([np.linalg.norm(apply(a,p)-q)for a,p,q in zip(alt,px,en)])
    print('Контроль, м. СКО и максимум',np.sqrt(np.mean(err**2)),err.max())
    out('march-ties.csv',[[name,*t,*w,d] for name,t,w,d in zip(area,z,en,err)],'label crop_x crop_y ref_crop_x ref_crop_y E N loo_m',1)
    rows=[]
    for nm,p in marks.items():
        anchor=apply(m,p);all0=np.array([apply(a,p)for a in alt])
        print(nm,anchor.round(),np.round(np.linalg.norm(anchor-xy['N3'])))
        for k in names:
            d=np.linalg.norm(all0-xy[k],axis=1)
            rows.append([nm,*p,*anchor,k,np.linalg.norm(anchor-xy[k]),d.min(),d.max()])
    out('march.csv',rows,'mark x y E N id distance_m loo_min_m loo_max_m',0)
    if '--figure'not in sys.argv:return
    img=mapdata()
    import matplotlib.pyplot as plt
    from matplotlib.patches import Ellipse
    fig,aa=plt.subplots(1,2,figsize=(14,6.6))
    navy='#122635'
    fig.text(.044,.916,'Что означает «юго-западнее Кунда» в сводке за март 1944 года',size=18,color=navy,weight='bold')
    fig.text(.044,.86,'Слева архивная схема. Справа поверх неё нанесены центры 25 выемок и ориентиры. Область обведена с запасом в 1 км.',size=11,color=navy)
    for i,ax in enumerate(aa):
        ax.imshow(img,cmap='gray',vmin=0,vmax=255)
        ax.set_xlim(85,1098);ax.set_ylim(758,51);ax.axis('off')
        if i:
            a=inv(m,np.array([xy[k]for k in names]))
            ax.scatter(*a.T,s=8,c='#007f76',zorder=4)
            ax.scatter(*px.T,s=21,marker='+',color='#4278b5')
            ax.add_patch(Ellipse(a.mean(0),114,114,fill=False,lw=2,color='#007f76'))
            ax.annotate('N, L, A–F, G',a.mean(0)+[0,-57],(554,110),fontsize=12,weight='bold',color='#005248',bbox=dict(facecolor='white',alpha=.91,edgecolor='none'),arrowprops=dict(arrowstyle='->',color='#005248',lw=1.5))
            for nm in ['цифра 2','17.3 восток','17.3 юг']:
                ax.add_patch(Ellipse(marks[nm],108,97,fill=False,lw=1.6,color='#b54321'))
            ax.plot([116,116+5000/np.linalg.norm(m[0])],[707]*2,lw=4,color=navy)
            ax.text(116,685,'≈ 5 км',size=11,color=navy)
    fig.subplots_adjust(left=.038,right=.964,top=.825,bottom=.105,wspace=.024)
    fig.text(.044,.056,'NARA · T312-1630, 868 (000862)    /    Ориентиры EW 1 : 200 000 · Maa- ja Ruumiamet. Цвет и кресты добавлены. Значение кружка требует оговорки.',size=10,color=navy)
    fig.savefig(F/'march.jpg',dpi=152,pil_kwargs={'quality':91})
if __name__=='__main__':run()
