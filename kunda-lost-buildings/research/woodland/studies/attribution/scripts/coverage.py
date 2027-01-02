"""Поля немецких листов 1:50 000 в одинаковом увеличении, Беркли, через Mapster."""
from oj import *
from PIL import Image,ImageDraw,ImageFont
items=[('17-B','Карепа',363,5128),('17-D','Раквере',405,5116),
       ('19-D','Йыхви',299,5010),('32-A','Куртна',271,4960)]
def plate():
    L=1010
    im=Image.new('RGB',(2*L+120,1050),'#f4f1e9')
    dr=ImageDraw.Draw(im)
    for i,(tag,t,x,y) in enumerate(items):
        d=Image.open(next((W/'land').glob('z'+tag+'*.jpg')))
        u=42+i%2*(L+36);v=20+i//2*475
        dr.text((u,v+26),f'O-35-{tag}   /   '+t,font=ImageFont.truetype('DejaVuSans-Bold.ttf',37),fill='#14354b')
        im.paste(d.crop((x,y,x+L,y+352)),(u,v+99))
    dr.text((42,977),'Deutsche Heereskarte   ·   Ostland 1:50 000   ·   1944   ·   UC Berkeley Libraries, Mapster',font=ImageFont.truetype('DejaVuSans.ttf',30),fill='#08685e')
    im.save(F/'coverage.jpg',quality=92,optimize=True)
if __name__=='__main__':plate()
