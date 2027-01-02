"""Сверка с оригиналом и общий масштаб для схемы 1942 года и всех выемок."""
from port import *
from shore import nara, plt, ink, terra, paper
from matplotlib import patheffects as pe
from matplotlib.patches import Rectangle,ConnectionPatch
from scipy.spatial.distance import cdist
sea='#104b6d'
orange='#a13211'
green='#006451'
def markers(a,g,number=True):
    a.scatter(*g.T,s=27,facecolor=sea,edgecolor='white',linewidth=.85,zorder=4)
    if not number:return
    shifts=[(7,12),(-7,12),(4,10),(-5,12),(4,-11),(2,10),(-4,-10),(-11,2),(-10,1),(9,-5),(8,9),(8,-9),(6,-10),(-6,-10),(-11,2),(-7,10),(-10,8),(2,-11)]
    for i,pt in enumerate(g):
        a.annotate(str(i+1),pt,xytext=shifts[i],textcoords='offset points',va='center',ha='center',size=8,weight='bold',color=sea,path_effects=[pe.withStroke(linewidth=2.7,foreground='white')],zorder=6)
def geolab(a,t,pt,ad,c):
    a.annotate(t,pt,xytext=ad,textcoords='offset points',va='center',ha='center',color='white',size=10,weight='bold',bbox=dict(facecolor=c,edgecolor='none',pad=4),arrowprops=dict(arrowstyle='->',lw=1.5,color=c),zorder=7)
def photo():
    im=obtain('plan1942.tif');ew=obtain('p42ew_25T.png').convert('RGB')
    j,n,m=run(False)
    fig=plt.figure(figsize=(14,13.3),facecolor=paper)
    def T0(x,y,t,k=10,c=ink,b=False):
        fig.text(x,y,t,size=k,color=c,weight='bold'if b else 'normal',va='top',linespacing=1.31)
    T0(.035,.977,'Кунда, июнь 1942 года',24,b=True)
    T0(.035,.937,'У всех 18 номеров нашлось место на схеме города и порта. От ближайшей отметки до ям примерно два километра.',12)
    T0(.035,.887,'1   Схема 207-й охранной дивизии',15,b=True)
    T0(.035,.857,'Слева и ниже фрагменты подлинника. Контраст усилен для чтения.',9.5)
    T0(.468,.887,'2   Те же номера на довоенной карте',15,b=True)
    T0(.468,.857,'Положение приблизительное. Ошибка при исключении по одной опоре около 56 м.',9.5)
    a=fig.add_axes([.035,.312,.399,.526])
    a.imshow(ImageOps.autocontrast(im.crop((1260,563,5170,6060)),cutoff=(1.3,1)),vmin=0,vmax=255,cmap='gray')
    a.axis('off');a.set_anchor('NW')
    a=fig.add_axes([.468,.312,.498,.526])
    b=(0,0,2500,2500)
    a.imshow(ew.crop(b),extent=(640000+2*b[0],640000+2*b[2],6602000-2*b[3],6602000-2*b[1]),alpha=.72)
    a.set_anchor('NW')
    a.set_xlim(640075,644940);a.set_ylim(6597160,6602000);a.axis('off')
    markers(a,j)
    for ks,c,delta,lab in [(N+L,orange,(28,46),'N и L'),(S,green,(35,36),'A–F'),(['G'],green,(-19,-20),'G')]:
        pts=np.array([xy[k]for k in ks])
        a.scatter(*pts.T,facecolor=c,edgecolor='white',linewidth=.45,s=20,zorder=4)
        geolab(a,lab,pts.mean(axis=0),delta,c)
    ll=np.array([xy[k]for k in names])
    y,x=np.unravel_index(cdist(ll,j).argmin(),(len(names),len(j)))
    q=ll[y];v=j[x]
    a.plot([q[0],v[0]],[q[1],v[1]],linestyle=(0,(4,2)),lw=1.5,color=orange,zorder=3)
    a.text(*((q+v)/2),'  2,04 км  ',ha='center',va='center',size=11,color=orange,weight='bold',bbox=dict(facecolor='white',pad=3.0,edgecolor='none'))
    a.plot([640810,641810],[6597360]*2,color=ink,lw=3)
    a.text(641310,6597405,'1 км',color=ink,size=11,weight='bold',ha='center',va='bottom',path_effects=[pe.withStroke(linewidth=3,foreground='white')])
    a.annotate('С',xy=(644560,6601680),xytext=(644560,6601310),arrowprops={'color':ink,'arrowstyle':'-|>','lw':1.9},weight='bold',color=ink,size=12,ha='center')
    T0(.035,.299,'3   Перечень по Кунда от 22 июня',14,b=True)
    a=fig.add_axes([.035,.065,.285,.202])
    q=nara('T315-1604',1141)
    a.imshow(ImageOps.autocontrast(q.crop(tuple(int(z*u)for z,u in zip((.177,.39,.632,.615),q.size*2))),cutoff=(1,.3)),cmap='gray',vmin=0,vmax=255)
    a.set_anchor('NW');a.axis('off')
    T0(.351,.299,'Подпись и штамп на схеме',14,b=True)
    for x,b in [(.351,(1042,993,1886,1530)),(.526,(4910,4665,6030,5640))]:
        a=fig.add_axes([x,.124,.165,.135]);a.set_anchor('NW')
        a.imshow(ImageOps.autocontrast(im.crop(b),cutoff=(.08,.31)),vmin=0,vmax=255,cmap='gray');a.axis('off')
    T0(.351,.118,'Схему приняли 2 июня 1942 года.\nНазвание переводится как «Город и порт Кунда».',10)
    T0(.71,.299,'Что исключает проверка',14,b=True)
    T0(.71,.254,'В перечне девять станковых и девять\nручных пулемётов. По одному числу\nих легко принять за группы N и L.',10.6)
    T0(.71,.177,'На схеме крайние точки разделяют\nоколо 2,9 км. В лесу все N и L\nпомещаются в пределах 219 м.',10.6,orange,True)
    T0(.035,.042,'NARA  /  RG 242  /  T315-1604, 1083 и 1141. Подложка  /  Maa- ja Ruumiamet, Eesti Vabariigi topograafiline kaart 1 : 25 000. Все привязки и расстояния в L-EST97.',9.5)
    fig.savefig(F/'port.jpg',dpi=180,pil_kwargs={'quality':91,'optimize':True})
    plt.close(fig)
if __name__=='__main__':photo()
