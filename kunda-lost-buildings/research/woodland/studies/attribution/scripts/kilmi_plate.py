"""К иллюстрации EKLA 199, 49, 68b–68c. Наложения по Kilmi_map."""
from kilmi_map import *

from matplotlib.patheffects import withStroke
import matplotlib.pyplot as plt
ink='#163b3e';paper='#f7f6f1';teal='#005f5a';hot='#bd370d';blue='#1849ad';warm='#ffc054'
def scene(fig,pos0,tag):
    a=fig.add_axes(pos0)
    a.set_xticks([]);a.set_yticks([])
    for s in a.spines.values():s.set_visible(False)
    a.set_title(tag,loc='left',size=13,color=ink,fontweight='bold',pad=7)
    return a
def label(a,x,y,txt,c=ink,bg=paper,sz=10):
    a.text(x,y,txt,color=c,size=sz,va='center',ha='center',weight='bold',path_effects=[withStroke(foreground=bg,linewidth=3)],zorder=10)
def layer(a,im,b):
    box=(b[0],b[1],b[2],b[3]);a.imshow(im.crop(box).convert('RGB'),extent=(b[0],b[2],b[3],b[1]))
    a.set_xlim(b[0],b[2]);a.set_ylim(b[3],b[1])
def make():
    f=plt.figure(figsize=(13,15),facecolor=paper)
    f.text(.04,.960,'Где был сосняк из рассказа 1931 года',size=23,weight='bold',color=ink)
    f.text(.04,.923,'Две разные привязки. Край прибрежного владения в двух километрах от N и L.\nНазвание сосняка на старом плане относится к большому лесу. Место лагеря не указано.',size=12,color=ink,linespacing=1.42)
    ew0=Image.open(dir0/'kn-area-ew_25T.png');es=Image.open(dir0/'kl125851hi.jpg')
    for j in [0,1]:
        a=scene(f,[.04+.47*j,.494,.447,.379],('Лист EW, 1 : 25 000  ·  1930-е','Река Тоолсе и берег Кунда')[j])
        layer(a,ew0,(1070,590,2510,2000))
        if not j:continue
        edge=ewpx(tomap(kkedge,mk[0]));q=ewpx(esko())
        for pts,c in [(edge,hot),(q,teal)]:
            line,=a.plot(*pts.T,c=c,lw=2.2);line.set_path_effects([withStroke(linewidth=4,foreground=paper)])
        for k,r,p,d,c in [
            ('Двор',ewpx(refs()[0]),(1240,807),None,hot),('Хутор Кильми',ewpx(refs()[1]),(1354,1283),None,teal),
            ('N и L',ewpx(xy['N3']),(1373,1680),N+L,blue),('A–F и G',ewpx(xy['C']),(1990,1907),S+['G'],teal)]:
            pts=[ewpx(xy[t])for t in d]if d else [r]
            a.scatter(*np.array(pts).T,color=c,edgecolor=paper,s=28 if not d else 21,lw=.75,zorder=6)
            a.annotate(k,r,xytext=p,color=paper,ha='center',weight='bold',size=11,
                 bbox=dict(boxstyle='round,pad=.29',facecolor=c,edgecolor=paper),arrowprops=dict(arrowstyle='-',lw=2,color=c))
        a.plot(*ewpx(origin).T,'D',mfc='#fbca61',mec=ink,ms=6)
        label(a,2228,1420,'Кунда')
        a.plot([1113,1413],[1940,1940],color=ink,lw=3,path_effects=[withStroke(linewidth=5,foreground=paper)])
        label(a,1260,1880,'1 км')
    f.text(.04,.46,'Оранжевая линия — часть межи A170, зелёная — граница Эско по плану 1926 года. На этом масштабе почти совпали.\nРомбы справа — три возможных места отсчёта расстояния от Кунда. Двор — строения у реки в западной части участка.',color=ink,fontsize=10.6,linespacing=1.48)
    b=(902,480,2340,2880)
    im=Image.open(dir0/'estate58.jpg')
    for j in [0,1]:
        a=scene(f,[.04+.247*j,.101,.224,.299],('Мыза Кунда  ·  1858','Те же ориентиры')[j])
        layer(a,im,b)
        if not j:continue
        for ks,t,p,c in [(N+L,'N и L',(1440,1600),blue),(S,'A–F',(1812,2410),teal),(['G'],'G',(2192,2690),hot)]:
            pts=apply(rel([xy[t]for t in ks]),inv(hs[1858]))
            a.scatter(*pts.T,color=c,edgecolor=paper,lw=.7,s=23)
            label(a,*p,t,c)
    a=scene(f,[.536,.101,.42,.299],'Эско, 1926  ·  море справа, межа внизу')
    layer(a,es,(1490,2140,3150,3680))
    f.text(.04,.039,'Основания  ·  EAA.1317.1.3, л. 1  /  ERA.T-3.22.463, л. 1  /  Maa- ja Ruumiamet, EW и kk1940.\nНа нижних фрагментах север отклонён от вертикали. Указание на лагерь есть только в устном предании.',color=ink,fontsize=10.6,linespacing=1.42)
    f.savefig(F/'kilmi.jpg',dpi=166);plt.close(f)
if __name__=='__main__':make()
