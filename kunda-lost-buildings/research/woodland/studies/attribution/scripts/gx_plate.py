"""Положение соседнего кадра 58 в единых координатах американского указателя."""
from gx_control import *
from PIL import Image,ImageDraw,ImageFont
from flight_dates import getcrop
def render():
    im=Image.new('RGB',(1740,1490),'#f5f2ea')
    d=ImageDraw.Draw(im)
    dark='#153444';teal='#006558';red='#a83f27'
    def title(x,y,t,z=27,c=dark,w='-Bold',anc='lm'):
        d.text((x,y),t,font=ImageFont.truetype('DejaVuSans'+w+'.ttf',z),fill=c,anchor=anc)
    title(55,63,'Можно ли доверять рамке на схеме полёта?',47)
    title(55,120,'Контроль в том же квадрате 59N026E  ·  GX 856 SD, кадры 57–61  ·  серия прошла в стороне от ям',28,dark,'')
    src=Image.open(W/'land/x114.jpg')
    p0=np.array([2090,2460]);p1=p0+[335,300]
    offset=np.array([54,184])
    crop=src.crop((*p0,*p1)).convert('L').resize((871,780),Image.Resampling.LANCZOS)
    im.paste(crop,tuple(offset))
    u=adjust()
    def move(p):return offset+(np.array(p)-p0)*2.6
    for j in [58]:
        a=approx(j,-1)
        b=np.array([pix(*p) for p in geo(j,u)])
        for k,r,c in [(0,a,red),(1,b,teal)]:
            pts=[tuple(q)for q in move(r)]
            d.line(pts+pts[:1],fill=c,width=6)
            x,y=move(r.mean(0))
            d.ellipse((x-11,y-11,x+11,y+11),fill=c,outline='white',width=3)
    title(64,1001,'Схема 00114',26)
    title(64,1042,'■  № 58 по номерам 57 и 61',26,red)
    title(500,1042,'■  № 58 по местности',26,teal)
    title(64,1083,'Угол поворота между кадрами выбран меньший из двух.',25,dark,'')
    title(972,199,'Печать на снимке 58',30)
    im.paste(getcrop(Image.open(file(58)),(.81,.021,.988,.122),692),(973,239))
    title(974,688,'21 сентября 1944 года',33,teal)
    title(974,755,'Схема и карточка США',25)
    title(974,796,'22 октября 1944 года',29,red)
    title(974,871,'Британский каталог NCAP',25)
    title(974,912,'21 октября 1944 года',29,red)
    title(974,984,'Номер 58  ·  Центр смещён на 1,17 км.',26)
    title(974,1026,'До ям около 10 км от края снимка.',25,dark,'')
    d.line((54,1130,1686,1130),fill='#bcc5bf',width=3)
    title(55,1182,'На сколько пикселей схемы разошлись центры',31)
    for i,r in enumerate(dt('gx-control')):
        x=60+i*330
        title(x,1250,'№ '+r['кадр']+'    '+r['сдвиг_px'].replace('.',','),29)
        c=teal if r['контур']=='нарисован' else red
        d.rectangle((x,1290,x+10*float(r['сдвиг_px']),1318),fill=c)
        title(x,1356,'нарисован'if c==teal else 'восстановлен',23,c)
    title(54,1432,'NARA   ·   RG 373   /   M1765–306   /   GX 856 SD     |     Одна полоса. Проверка не задаёт точность других полётов.',25,dark,'')
    im.save(F/'gx-control.jpg',quality=91,optimize=True)
if __name__=='__main__':render()
