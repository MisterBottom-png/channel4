"""Опись Коверхара, приложение из 20 карт. Шаг 500 м на линейках, привязка EPSG:3067.
Выбор центров по символам до открытия высот."""
from oj import *
from PIL import Image,ImageDraw
import fitz,cv2 as cv
import re
from scipy import ndimage as ndi
from shapely.ops import unary_union
cv.setNumThreads(1)
def src(i):
    f=C/f'fi17map{i}.png'
    if not f.exists():
        d=fitz.open(W/'land/fi116466.pdf')
        r=d.extract_image(d[i+96].get_images()[0][0])
        a=cv.imdecode(np.frombuffer(r['image'],np.uint8),1)
        cv.imwrite(str(f),a,[cv.IMWRITE_PNG_COMPRESSION,2])
    return np.array(Image.open(f))
def controls(z):
    g=z.mean(2)<205
    y=np.where(g.sum(1)>.31*z.shape[1])[0]
    x=np.where(g.sum(0)>.29*z.shape[0])[0]
    return np.array([x[0],y[0],x[-1],y[-1]])
def ticks(z,frame):
    l,t,r,b=frame
    def means(k):
        a,n=ndi.label(ndi.maximum_filter1d(np.any(k,0),19))
        return np.array([(s.start+s.stop-1)/2 for s, in ndi.find_objects(a)if s.stop-s.start>53])
    return means(np.min(z[t-30:t-6],2)<100),means(np.min(z[:,r+6:r+35],2).T<100)
def sheet():
    dst=Image.new('RGB',(960,20*73),'white')
    d=ImageDraw.Draw(dst)
    for i in range(1,21):
        a=src(i)
        l,t,r,b=frame=controls(a)
        x,y=ticks(a,frame)
        print(i,frame,x,y,flush=True)
        im=Image.fromarray(a)
        y1=(i-1)*73
        for n,p in enumerate([im.crop((l,t-40,r,t+25)),im.crop((r-12,t,r+41,b)).rotate(90,expand=True)]):
            dst.paste(p.resize((907,35)),(41,y1+n*36))
            d.text((4,y1+n*36+4),str(i)+'EN'[n],fill='#154050')
    dst.save(W/'fi-scales.png')
# Первые полностью читаемые значения слева и сверху, км
first=[
 (288,6643.5),(286,6645),(287,6644.5),(288,6645),(286.5,6645.5),
 (287.5,6645.5),(287,6646.5),(287.5,6646),(288,6646),(288.5,6645.5),
 (288.5,6646.5),(289.5,6646.5),(286.5,6646.5),(287.5,6647),(288,6646.5),
 (288.5,6647),(288,6647),(289.5,6647),(291,6647.5),(286,6646)]
sc=np.array([1.47638,-1.47638])
def polys():
    v=defaultdict(list)
    for r in getj(W/'catalog/ffiK')['features']:
        b=r['properties'];n=b['kohdenimi'].strip()
        if re.fullmatch('Koverhar [0-9]+',n):v[int(n.split()[-1])].append(shape(r['geometry']))
    return {i:unary_union(g)for i,g in v.items()}
def locate(i,z):
    frame=controls(z)
    q=ticks(z,frame)
    off=np.array([np.median(t/sc[k]-500*np.arange(len(t))*np.sign(sc[k])) for k,t in enumerate(q)])
    return frame,np.array(first[i-1])*1000-off
def candidates(i,a,g):
    (l,t,r,b),off=locate(i,a)
    red,green,blue=cv.split(a)
    for color,m in [('с', (blue>145)&(green<114)&(red<105)),('к',(red>157)&(green<85)&(blue<100)),('б',(red<63)&(green>105)&(blue>96))]:
        n,lab,sta,cen=cv.connectedComponentsWithStats(m.astype('B'),connectivity=8)
        for k in np.flatnonzero((sta[:,2:4].min(1)>=15)&(sta[:,2:4].max(1)<=31)&(sta[:,4]>136)):
            left,top,w,h,area=sta[k]
            x,y=cen[k]
            if x<l+10 or y<t+10 or x>r-10 or y>b-10:continue
            u,v=np.rint(cen[k]).astype(int)
            if color=='с':
                if max(w,h)<=20 and area>218:name='землянка'
                elif min(w,h)>24 and .39<area/(w*h)<.63:name='машина'
                else:continue
            elif color=='б':
                if max(w,h)>21:continue
                name='противотанковая'
            elif max(w,h)<20:name='пулемёт'
            elif 21<=max(w,h)<=25:name='огневая'
            elif min(w,h)>=27:name='орудие'
            else:continue
            p=Point(off+cen[k]/sc)
            d,j=min((m.distance(p),j)for j,m in g.items())
            if d>2.0:continue
            yield [j,name,i,u,v,p.x,p.y,d]
def new():
    import math
    g=polys();a=[]
    for i in range(1,21):
        im=src(i)
        for b in candidates(i,im,g):
            if any(np.linalg.norm(np.subtract(b[5:7],x[5:7]))<2.5 for x in a):continue
            a.append(b)
    return sorted(a,key=lambda r:(r[1],r[0],r[2],r[4]))
def review(a):
    s=42;h=56;n=18
    im=Image.new('RGB',(s*n,h*((len(a)+n-1)//n)),'#fff')
    d=ImageDraw.Draw(im)
    for i in range(1,21):
        u=Image.fromarray(src(i))
        for k,r in enumerate(a):
            if i!=r[2]:continue
            x,y=r[3:5];a0=k%n*s;b0=k//n*h
            im.paste(u.crop((x-20,y-20,x+20,y+20)),(a0,b0))
            d.text((a0+2,b0+41),str(k+1),fill='#1d3940')
    im.save(W/'fi-check.jpg',quality=96)
def run():
    from collections import Counter
    b=new()
    print(Counter(r[1] for r in b))
    review(b)
    out('fi-mark.csv',[[i+1,*r]for i,r in enumerate(b)],'номер участок знак карта x y E N вне_полигона_м',3)
if __name__=='__main__':run()
