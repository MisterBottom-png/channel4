from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np
B=Path(__file__).resolve().parent
def color(name):
 a=np.array(Image.open(B/(name+'.tif'))).astype(float)
 stops=[-90,-55,-28,-10,0,9,23,42,70]
 colors=np.array([[8,31,62],[10,71,112],[10,123,150],[130,195,192],[247,246,225],[240,218,162],[212,148,88],[162,85,42],[98,45,28]])
 rgb=np.dstack([np.interp(a,stops,c)for c in colors.T])
 rgb[a==-32768]=[192,193,189]
 return Image.fromarray(rgb.astype('uint8'))
from spacing import north,slots,fin,read
from PIL import ImageFont
from functools import lru_cache

@lru_cache(None)
def font(size,bold):
    return ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoSans-'+('Bold'if bold else 'Regular')+'.ttf',size)

ink='#123839';muted='#405e5f';paper='#f7f5eb';teal='#09675e';red='#a63020'
out=Image.new('RGB',(1600,1930),paper)
d=ImageDraw.Draw(out)
def title(x,y,t,size,c=ink,b=1,anchor='lt',stroke=0):
    d.text((x,y),t,fill=c,font=font(size,b),anchor=anchor,stroke_width=stroke,stroke_fill='white')
def box(x,y,w,h,c):d.rectangle((x,y,x+w,y+h),fill=c)
def pt(x,y,r,c,width=2):
    d.ellipse((x-r,y-r,x+r,y+r),outline=c,width=width)
def panel(x,y,name,site,fi=False):
    tile=color(name).resize((720,720),Image.Resampling.BICUBIC)
    out.paste(tile,(x,y))
    def xy(z):
        u=(z-site)*2.25
        return x+360+u.real,y+360-u.imag
    if fi:
        for i,v in fin.items():
            a,b=xy(v)
            pt(a,b,10,'white',4)
            pt(a,b,9,red,2)
    else:
        offsets={'N6':(17,26),'N7':(34,-4),'N9':(-23,27),'N8':(12,30),'N4':(-31,-7),
                 'L2':(-1,25),'L3':(23,16),'L5':(-22,-18),'L4':(19,-17),
                 'L7':(-26,2),'L8':(-25,-8),'L9':(25,11),'L1':(16,-22),'L6':(18,18)}
        for k,v in (north|slots).items():
            a,b=xy(v)
            dx,dy=offsets.get(k,(0,-30))
            title(a+dx,b+dy,k,23,ink if k.startswith('N')else red,1,'mm',3)
    box(x+19,y+650,161,53,paper)
    box(x+42,y+687,112,5,ink)
    title(x+98,y+669,'50 м',21,ink,1,'mm')
    title(x+684,y+32,'↑ С',24,ink,1,'mm',3)

box(0,0,1600,174,ink)
title(60,31,'ОЯКЮЛА    /    ХАНКО                                      СРАВНЕНИЕ ЛАЗЕРНЫХ СЪЁМОК',22,'#95ded0')
title(58,78,'Кунда и лагерь Коверхар 42',61,'white')
for x,name,t in [(60,'Кунда   ·   Эстония','2021     N — широкие ямы, L — узкие выемки'),(820,'Коверхар 42   ·   Финляндия','2011     Кружки — 22 знака ям на карте № 6')]:
    title(x,211,name,35)
    title(x,265,t,25,muted,0)
panel(60,314,'OjakulaN',640460+6598320j)
panel(820,314,'Koverhar42',287809+6644987j,True)
title(60,1060,'25,6 м',37,teal)
title(820,1060,'12,8 м',37,teal)
for x,t in [(60,'в выборке из 18 ям N и L'),(820,'у 22 ям по финской описи')]:
    title(x+145,1069,t,25,ink,0)
title(60,1125,'Показана медиана расстояний от каждой ямы до ближайшей в своей выборке. Состав выборок различается.',23,ink,0)
title(60,1164,'Оба участка 320 × 320 м. Синим показаны углубления, охрой — возвышения. Север вверху.',23,muted,0)
title(60,1200,'Средняя плотность точек земли на 1 м² в Кунда — 13,72, в Коверхаре — 0,45.',23,muted,0)
box(60,1254,1480,2,'#acbdb1')
title(60,1287,'Образуют ли ямы квадрат со стороной 64 м?',39)
x0,y0=306,1578
s=4.18
best=next(r for r in read('layouts.csv')if r['group']=='N' and r['model']=='square64')
labels=best['order'].split()
z=np.array([north[i] for i in labels])
u=np.exp(2j*np.pi*np.arange(4)/4)
rot=np.angle(((z-z.mean())*u.conj()).mean())
v=70*.9144/np.sqrt(2)*np.exp(1j*rot)*u
def xy(v):
    return (x0+s*v.real,y0-s*v.imag)
def edges(a):
    return zip(a,np.roll(a,-1))
for f,g in edges(v):
    for i in range(14):
        d.line([xy(f+(g-f)*i/14),xy(f+(g-f)*(i+.53)/14)],fill=teal,width=5)
for (f,g),dist,off in zip(edges(z-z.mean()),best['side_lengths_m'].split(),[(0,31),(49,7),(0,-31),(-52,0)]):
    d.line([xy(f),xy(g)],fill=red,width=5)
    x,y=xy((f+g)/2)
    title(x+off[0],y+off[1],dist.replace('.',',')+' м',22,red,1,'mm',3)
for label,val in zip(labels,z-z.mean()):
    x,y=xy(val)
    d.ellipse((x-8,y-8,x+8,y+8),fill=red)
    title(x+(-25 if val.real<0 else 25),y+(20 if val.imag<0 else -20),label,22,ink,1,'mm',2)
title(616,1384,'Лучшая из 126 четвёрок N1–N9',32)
title(616,1441,'Сплошная линия соединяет реальные центры ям.',26,red,1)
title(616,1483,'Пунктир показывает квадрат из справочника 1943 года.',25,teal,1)
title(616,1551,'Средняя квадратичная ошибка по вершинам — 11,5 м.',25,ink,0)
title(616,1592,'В этой четвёрке N6 занимает угол. Среди восьми',25,ink,0)
title(616,1633,'остальных ям вокруг N6 есть разрыв в 132°.',25,ink,0)
title(616,1692,'Сходство с типовой батареей слабое. Рельеф оставляет',25,ink,0)
title(616,1733,'открытой версию укрытий или хранилищ.',25,ink,0)
box(0,1810,1600,120,ink)
title(60,1836,'Источники    Maa- ja Ruumiamet 2021   ·   Maanmittauslaitos 2011   ·   J. Lagerstedt, Hanko 2016, карта 6',22,'white',0)
title(60,1877,'Схема    US Military Intelligence Service, German Antiaircraft Artillery, 1943, § 15    /    Расчёты проекта Kunda',21,'#b6dcd5',0)
out.save(B/'Kunda-Koverhar.jpg',quality=95,subsampling=0)
