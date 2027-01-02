"""Различия двух торцов G, уровни и проверка подхода. Все расстояния и высоты в метрах."""
from g_access import *
from powerline import crop,G
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
from matplotlib.patheffects import withStroke
paper='#fcfbf6';cyan='#0e6667';ink='#103543';hot='#b64311';blue='#22518b'
def tm(a,title,l='',m=''):
    a.set_title(title,size=13,color=ink,fontweight='bold',loc='left',pad=10)
    a.set_xlabel(l,size=10,color=ink);a.set_ylabel(m,size=10,color=ink)
    a.spines[['top','right']].set_visible(False)
    a.tick_params(colors=ink,labelsize=9)
    a.grid(color='#e1e3df',lw=.8);a.set_axisbelow(True)
def build():
    fig=plt.figure(figsize=(14,11.8),facecolor=paper)
    fig.text(.046,.947,'G  /  Один пологий торец и один крутой',size=23,weight='bold',color=ink)
    fig.text(.046,.913,'Положение на снимке 1959 года и два лазерных прохода. Ось 92,5° по рельефу. На профилях расстояния в метрах.',size=12,color=ink)
    a=fig.add_axes([.054,.565,.298,.29]);tm(a,'Как попасть с дороги')
    a.imshow(crop(141951,G[0]-53,G[1]-27,106,88,.25),extent=(-53,53,-61,27),cmap='gray',vmin=0,vmax=255)
    a.grid(False);a.set_xticks([]);a.set_yticks([])
    def lab(x,y,t,col=ink):
        a.text(x,y,t,ha='center',color=col,size=10,weight='bold',path_effects=[withStroke(foreground='white',linewidth=3)])
    for rt,tu,tag,color in [(10,16,'141951',cyan),(0,0,'ныне',hot)]:
        d0,p,norm=path(rt,tu,tag);a.plot(*p.T,lw=2.2,color=color,path_effects=[withStroke(foreground='white',linewidth=4)])
    lab(-24,5,'запад',cyan);lab(30,5,'восток',hot)
    lab(15,-28,'дорога 1959');lab(1,9,'G')
    a.plot(0,0,'o',color=ink);a.plot([-46,-26],[-54,-54],color='white',lw=2.8)
    lab(-36,-51,'20 м')
    a=fig.add_axes([.413,.565,.535,.29]);tm(a,'2021  /  от высоты лесной опушки к дну','По оси, запад слева','Поперёк, север вверху')
    pal=LinearSegmentedColormap.from_list('ink',['#101f43','#044e6c','#4395a0','#b1d5cd','#f4f0e2','#f4ba71','#b2461a'])
    d=np.linspace(-13,13,261);h=np.linspace(-6,6,121)
    z=get(getgrid('G',2021)['g'],d,h[:,None])
    a.imshow(z,cmap=pal,extent=(-13,13,6,-6),vmin=-2.2,vmax=1.1);a.grid(False)
    cp=a.contour(d,h,z,levels=[-1.6,-.9,-.2,.2],colors=['#fffdfa','#fcfefd',ink,hot],linewidths=.9)
    a.clabel(cp,fmt=lambda t:('%+.1f'%t).replace('.',','),fontsize=8)
    a.plot([-12,12],[0,0],'--',color='#e4b85b',lw=1);a.plot(2,0,'o',mec='white',mfc='none',ms=12)
    a=fig.add_axes([.073,.322,.875,.157]);tm(a,'Высота земли  /  продольный разрез без вычитания уклона','Запад  ←  центр G  →  восток','Высота, м')
    d=np.arange(-14,14.01,.1)
    for y,c in zip(years,[hot,cyan]):
        f=getgrid('G',y);z=get(ndi.gaussian_filter(f['z'],1.5),d)
        a.plot(d,z,lw=2,color=c,label=str(y))
    a.axhline(43.02,ls='--',color=blue,lw=1.3,label='перелив 43,02 м')
    a.text(-9.8,42.01,'западный спуск',color=cyan,size=11,weight='bold')
    a.annotate('локальное углубление',(2,40.98),(3.8,40.86),size=10,arrowprops=dict(arrowstyle='->',color=ink),color=ink)
    a.set_xlim(-14,14);a.set_ylim(40.61,43.89);a.legend(ncols=3,loc='upper left',fontsize=9,framealpha=.8)
    a=fig.add_axes([.073,.099,.399,.146]);tm(a,'2021  /  три поперечника','Север слева, юг справа','Относительная высота')
    for s,c in [(-6,cyan),(0,blue),(5,hot)]:
        h=np.arange(-6,6.01,.1)
        a.plot(h,get(f['g'],s,h),color=c,label='%+d м'%s,lw=2)
    a.legend(ncols=3,fontsize=8,loc='lower right');a.set_xlim(-6,6);a.set_ylim(-2.41,.7)
    a=fig.add_axes([.545,.099,.405,.146]);tm(a,'От центра G до дороги  /  полоса 2,5 м','Путь, м','Высота, м')
    for t0,tag,c,title in [(16,'141951',cyan,'огибая с запада'),(0,'ныне',hot,'через восток')]:
        xyh=np.array([[r[k]for k in ['s','zmed','edge1','edge2']]for r in dt('G-lanes')if r['year']=='2021'and int(r['start_m'])==t0 and r['target']==tag],float)
        a.plot(*xyh[:,:2].T,color=c,lw=2,label=title)
        a.fill_between(xyh[:,0],xyh[:,2],xyh[:,3],color=c,alpha=.16)
    a.set_xlim(0,72);a.legend(fontsize=9)
    fig.text(.045,.025,'Цветом на плане показан рельеф относительно местного уклона. Траектории — проверочные, колеи не установлены. Maa- ja Ruumiamet, V-2420, LAZ 597640.',fontsize=10,color=ink)
    fig.savefig(F/'G.jpg',dpi=151,facecolor=paper,pil_kwargs={'quality':91})
if __name__=='__main__':build()
