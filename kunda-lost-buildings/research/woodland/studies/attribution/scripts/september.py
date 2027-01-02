"""Три выдержки из издания архивных документов. Срезы в исходном разрешении."""
from oj import *
from PIL import Image,ImageDraw,ImageFont
def plate():
    cuts=[(143,1302,1576,'22 сентября   /   Ленинградский фронт','№ 78   ·   С. 112'),
          (148,432,642,'23 сентября   /   8-я армия','№ 83   ·   С. 118'),
          (150,1039,1122,'25 сентября   /   Донесение 8-й армии','№ 85   ·   С. 119')]
    panel=Image.new('RGB',(1164,sum(hi-lo+120 for k,lo,hi,_,_ in cuts)+100),'#f4f1e9')
    y=4
    dr=ImageDraw.Draw(panel)
    def title(pos,st,size,anchor='lm',color='#14354b',w=''):
        font=ImageFont.truetype('DejaVuSans'+w+'.ttf',size)
        dr.text(pos,st,font=font,fill=color,anchor=anchor)
    for k,lo,hi,cap,code in cuts:
        title((37,y+55),cap,32,w='-Bold')
        title((1125,y+57),code,25,anchor='rm',color='#08685e')
        im=Image.open(W/f'land/fr44-{k}-1.jpg')
        panel.paste(im.crop((23,lo,1123,hi)),(32,y+99))
        y+=hi-lo+120
    title((35,y+46),'«Русский архив. Великая Отечественная»   /   Т. 15 (4–10)   /   1944 год',25)
    panel.save(F/'september.jpg',quality=92,optimize=True)
if __name__=='__main__':plate()
