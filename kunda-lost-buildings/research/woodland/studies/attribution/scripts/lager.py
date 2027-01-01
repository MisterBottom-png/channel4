"""Чтение приказа, поправки и отчётов о лагере Кунда. Изображения только из оригиналов NARA."""
from shore import nara, ink, terra, paper, plt, ImageOps
from oj import *
def piece(fig,rect,t,sub,r,p,c,rot=0):
    x,y,w,h=rect
    fig.text(x,y+h+.044,t,color=ink,weight='bold',size=13,va='top')
    fig.text(x,y+h+.019,sub,color=terra,size=9.7,va='top')
    im=nara('T315-'+str(r),p).rotate(rot,expand=True)
    im=ImageOps.autocontrast(im.crop(tuple(int(z*u)for z,u in zip(c,im.size*2))),cutoff=(1,.3))
    a=fig.add_axes(rect)
    a.imshow(im,cmap='gray',vmin=0,vmax=255)
    a.set_anchor('NW')
    a.axis('off')
def plot():
    fig=plt.figure(figsize=(11.6,12),facecolor=paper)
    fig.text(.04,.945,'Что означает «лагерь Кунда»',size=24,color=ink,weight='bold')
    fig.text(.04,.915,'207-я охранная дивизия  /  Весна и лето 1943 года  /  Вверху один лист в двух положениях',size=12,color=ink)
    piece(fig,(.04,.691,.44,.145),'1   Изначально 600 в Раквере','T315-1606  ·  1143 / 001139  ·  текст под вклейкой',1606,1143,(.146,.635,.86,.784))
    piece(fig,(.52,.691,.44,.145),'2   Кунда и Вызу по 300','T315-1606  ·  1142 / 001138  ·  вклейка',1606,1142,(.135,.634,.861,.784))
    piece(fig,(.04,.406,.92,.238),'3   Строка Кунда в отчёте о движении людей','T315-1607  ·  354 / 000351  ·  31 мая — 10 июня. Прочтение справа проверено по сумме строки.',1607,354,(.049,.211,.777,.517),270)
    fig.text(.04,.39,'264 + 5 − 1 − 16 − 2 − 24 − 1 = 225 человек',color=ink,size=14,weight='bold')
    piece(fig,(.04,.151,.44,.145),'4   Приказ о расформировании','T315-1606  ·  819 / 000815  ·  запись 15 июня',1606,819,(.088,.442,.755,.612))
    piece(fig,(.52,.151,.44,.145),'5   Имущество сдаётся в Тарту','T315-1607  ·  348 / 000345  ·  приложение 401',1607,348,(.113,.62,.885,.756))
    fig.text(.04,.117,'Ни один из этих листов не даёт адреса лагеря в Кунда.',color=terra,weight='bold',size=14)
    fig.text(.04,.079,'Источник  /  NARA, RG 242. В подписях указаны номер кадра в каталоге и номер счётчика на плёнке.\nВырезки показаны с повышенным контрастом. Полные кадры открываются по ссылкам LK02, LK03, LK12–14.',color=ink,size=10,linespacing=1.5)
    fig.savefig(F/'lager.jpg',dpi=180,pil_kwargs={'quality':91,'optimize':True})
    plt.close(fig)
if __name__=='__main__':plot()
