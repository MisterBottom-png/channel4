"""Проверка ссылок на оригиналы T1022 и составление иллюстрации по сканам.
python navy.py             — пять TIFF для иллюстрации
python navy.py --all       — также сверка остальных записей naval.csv (около 1,5 ГБ по сети)
Уменьшенные копии сохраняются только в папке работы."""
from oj import *
from PIL import Image,ImageDraw,ImageFont,ImageOps
import sys,io,requests,time
def facsimile(row):
    d=W/'scans'/('%s_%04d_2400raw.jpg'%(row['плёнка'],int(row['кадр'])))
    if not d.exists() or '--all' in sys.argv:
        d.parent.mkdir(parents=True,exist_ok=True)
        a=requests.get(row['url'],timeout=120)
        a.raise_for_status()
        assert hashlib.sha256(a.content).hexdigest()==row['sha256'],row['url']
        with Image.open(io.BytesIO(a.content))as im:
            assert im.size==(int(row['ш_пикс']),int(row['в_пикс']))
            im.thumbnail((2400,2400))
            im.convert('L').save(d,quality=95)
        time.sleep(1)
    return Image.open(d)
def figure():
    ww=1610
    im=Image.new('RGB',(ww,1640),'#faf7f0')
    draw=ImageDraw.Draw(im)
    face='/usr/share/fonts/truetype/dejavu/DejaVuSans'
    def text(x,y,s,n=26,c='#102f41',bold=False):
        f=ImageFont.truetype(face+('-Bold'if bold else '')+'.ttf',n)
        assert f.getbbox(s)[2]+x<ww,(s,x,f.getbbox(s))
        draw.text((x,y),s,font=f,fill=c)
    src={}
    for row in dt('naval'):
        k=(int(row['плёнка'][-4:]),int(row['кадр']))
        if k in ((3792,375),(3743,680),(2738,295),(3792,979),(3793,933))or '--all'in sys.argv:
            src[k]=facsimile(row)
    def paste(k,area,x,y,w,lev=0):
        z=src[k].crop(area)
        if lev:z=ImageOps.autocontrast(z,cutoff=lev)
        h=round(z.height*w/z.width)
        im.paste(z.resize((w,h),Image.Resampling.LANCZOS),(x,y))
        return y+h
    color='#9b4126'
    text(53,29,'Кунда • Что именно видно в документах флота',48,bold=True)
    text(55,103,'На каждой подписи указаны номер плёнки T1022 и номер изображения в каталоге NARA.',27)
    text(55,176,'25 июня 1944  /  3792 · 375',30,color,True)
    text(761,176,'12 августа 1944  /  3743 · 680',30,color,True)
    h=paste((3792,375),(248,1344,903,1476),55,233,619,1)
    h2=paste((3743,680),(503,1760,1830,1899),761,232,800,1)
    text(55,377,'Два орудия 4 см и два 2 см.',27)
    text(761,377,'Завершено второе проволочное заграждение.',27)
    text(55,452,'Кунда  /  2738 · 295',30,color,True)
    text(860,452,'Большой Тютерс  /  3793 · 933',30,color,True)
    paste((2738,295),(90,319,2170,1996),55,508,735,1)
    paste((3793,933),(146,252,2246,2009),860,508,690,1)
    text(55,1124,'L и M в заливе — участки огня на воде.',27)
    text(55,1164,'Наземных сооружений на схеме нет.',27)
    text(860,1124,'Контрольный план другой батареи.',27)
    text(860,1164,'Подписаны орудия, бараки и хранилища.',27)
    text(55,1253,'Формуляр 1944 года  /  3792 · 979',30,color,True)
    paste((3792,979),(189,831,1502,1127),55,1318,995,1)
    for i,line in enumerate(['Заполняемый лист 4а мог бы','связать укрытия с батареей.','Схема для Кунда с таким','содержанием пока не найдена.']):
        text(1090,1331+43*i,line,26)
    text(55,1572,'Фрагменты сканов в разных масштабах. Для чтения усилен контраст. Ссылки и контрольные суммы в naval.csv.',23)
    im.save(F/'navy.jpg',quality=93)
if __name__=='__main__':figure()
