"""M1765/306. Вручную сверенные даты, первичные ссылки, листы соседних квадратов.
Проверить при наличии файлов можно без сети. С --download скачать выбранные соседние
листы. С --all также скачать и сравнить остальные просмотренные заголовки.
"""
from oj import *
from PIL import Image,ImageDraw,ImageFont
import sys,requests,re
local={88,93,94,96,110}
notes={
 68:('18581 SK','21 Jul 41','117–127'),
 88:('18581 SK','2 Jul 41','96–98, 109–117'),
 129:('18581 SK','21 Jul 41','до 96'),
 69:('1017 SK','30 JUL 41','F224/41'),
 96:('1017 SK','30 JUL 41','F224/41'),
 71:('958 SG','30 JUL 41','F231'),
 93:('958 SG','30 JUL 41','F231'),
 130:('958 SG','30 JUL 41','F231'),
 72:('958 SK','30 JUL 41','F232, 076'),
 94:('958 SK','30 JUL 41','F232, 068–075'),
 131:('958 SK','30 JUL 41','F232'),
 79:('4129 SD','26 JUN 44','F-539/44, 100–122'),
 80:('4129 SD','26 JUN 44','F-539/44, до 141'),
 81:('4129 SD','26 JUN 44','F-539/44, от 75'),
 110:('4129 SD','26 JUN 44','F-539/44, 141–182'),
 86:('856 SD','22 OCT 44','F1475, контроль'),
 114:('856 SD','22 OCT 44','F1475, контроль'),
 206:('856 SD','22 OCT 44','F1475, контроль')}
def item(j):
    fn=f'm1765-306-{j:05d}.jpg'
    return B/'sources'/fn if j in local else W/'land'/'x114.jpg' if j==114 else W/'extra'/fn
def check():
    for r in dt('m1765-side'):
        j=int(r['index'])
        if j not in notes and '--all' not in sys.argv:continue
        f=item(j)
        if not f.exists() and '--download' in sys.argv and j not in local:
            f.parent.mkdir(parents=True,exist_ok=True)
            req=requests.get(r['url'],timeout=95)
            req.raise_for_status()
            assert hashlib.sha256(req.content).hexdigest()==r['sha256']
            f.write_bytes(req.content)
        assert f.exists() and digest(f)==r['sha256'],f
def getcrop(im,xx,w):
    a,b,c,d=xx
    m,n=im.size
    y=im.crop((round(m*a),round(b*n),round(c*m),round(d*n))).convert('L')
    return y.resize((w,round(y.height*w/y.width)),Image.Resampling.LANCZOS)
def plate():
    canvas=Image.new('RGB',(1740,1550),'#f4f1e9')
    dr=ImageDraw.Draw(canvas)
    def title(x,y,t,z=35,c='#14354b',w='-Bold'):
        dr.text((x,y),t,font=ImageFont.truetype('DejaVuSans'+w+'.ttf',z),fill=c,anchor='lm')
    title(50,65,'GX 18581 SK    /    Одна серия, две даты на схемах',46)
    for i,(j,lon,tag) in enumerate([(68,25,'18894X'),(88,26,'18893X'),(129,27,'18892X')]):
        y=114+269*i
        im=Image.open(item(j))
        title(54,y+28,f'59N0{lon}E     ·     файл {j:05d}     ·     {tag}',30)
        title(1300,y+28,notes[j][1].replace('Jul','июля')+' г.',33,'#963e28' if j==88 else '#08685e')
        canvas.paste(getcrop(im,(.2,.133,.576,.179),1630),(55,y+58))
    title(50,985,'Кадры на стыках соседних листов',38)
    for i,(j,p,fn) in enumerate([(68,(.653,.491,.763,.594),117),(88,(.327,.484,.443,.59),117),
                               (88,(.647,.597,.761,.71),96),(129,(.318,.592,.43,.704),96)]):
        x=[55,461,887,1293][i]
        im=Image.open(item(j))
        title(x,1043,f'{j:05d}    /    кадр {fn}',28,'#08685e','')
        canvas.paste(getcrop(im,p,387),(x,1073))
    title(55,1508,'NARA   ·   RG 373   ·   M1765   /   306      |      Дату самого отпечатка № 109 пока прочитать нельзя.',28,'#14354b','')
    canvas.save(F/'flight-dates.jpg',quality=92,optimize=True)
if __name__=='__main__':check();plate()
