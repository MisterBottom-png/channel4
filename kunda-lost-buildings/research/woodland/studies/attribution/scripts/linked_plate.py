"""Оригинальные фрагменты карты 6 отдельно от проверки, затем те же окна в Оякюла."""
from linked_check import *
from way_figure import blue,red,dk,grey,gold,LinearSegmentedColormap,plt,Line2D
import matplotlib.patheffects as pe
halo=[pe.withStroke(linewidth=2.7,foreground='#fffefa')]
cm=LinearSegmentedColormap.from_list('local',['#10384f','#6295ac','#fbf7ef','#dcbf92','#974827'])
em='#822c3b'
def image(ax,z,show=False,**kw):
    ax.imshow(z,extent=[-140.25,140.25,-140.25,140.25],origin='lower',interpolation='bilinear',**kw)
    ax.set(xlim=(-140,140),ylim=(-140,140),xticks=[],yticks=[])
    for sp in ax.spines.values():sp.set_visible(False)
    if show:
        ax.plot([-128,-78],[-128,-128],lw=2.4,color=dk,path_effects=halo)
        ax.text(-72,-127,'50 м',color=dk,va='center',fontsize=8,path_effects=halo)
def layer(ax,k,z,mode):
    image(ax,z['g'],True,cmap=cm,vmin=-.42,vmax=.42)
    a,lab=longmask(k,z,.20)
    if mode=='план':
        b=map6(k)[1]
        ax.contour(c0,c0,b,[.5],colors='#ef7730',linewidths=.85,alpha=.95)
    if mode=='путь':
        for _,q in roads():
            l0=np.asarray(q.coords)-locations[k]
            ax.plot(*l0.T,color='#ec8b20',lw=1,alpha=.9)
    if mode:
        keep=np.isin(lab,[r['pix']for r in a if r['span']>=20])
        line=ndi.binary_dilation(keep,iterations=1)
        if keep.any():
            mask=np.zeros((*line.shape,4))
            mask[line]=[.57,.01,.27,.54]
            mask[keep]=[.59,.0,.24,.93]
            image(ax,mask)
        if mode=='путь':
            for n,p in centers(k).items():
                e=p-locations[k]
                ax.plot(*e,marker='o',ms=5,markeredgewidth=.75,mfc='none',mec=dk)
                ax.text(*(e+[3,4]),n,fontsize=6.9,fontweight=650,color=dk,path_effects=halo)
def plates():
    fig,ax=plt.subplots(4,3,figsize=(11.9,17.6))
    fig.subplots_adjust(left=.022,right=.978,bottom=.054,top=.905,hspace=.195,wspace=.04)
    fig.text(.028,.971,'Видны ли документированные ходы?',fontsize=20,weight=760,color=dk)
    fig.text(.028,.951,'Коверхар, Финляндия. В каждом ряду — один и тот же квадрат 280 × 280 м. Север вверху.',fontsize=11,color=grey)
    for i,k in enumerate(('10','14','15','42')):
        a,b=map6(k)
        z=cropped(k,2011)
        image(ax[i,0],a)
        layer(ax[i,1],k,z,'')
        layer(ax[i,2],k,z,'план')
        for q,t in zip(ax[i],[f'Коверхар {k}   ·   карта 6','Рельеф 2011 года','Сравнение с планом']):
            q.set_title(t,fontsize=11.6,pad=6,loc='left',color=dk,weight=660)
    fig.text(.03,.036,'Оранжевым обведены красные линии плана. Малиновым показаны понижения с бортами от 20 см, размах от 20 м.',fontsize=9.9,color=dk)
    fig.text(.03,.019,'Maanmittauslaitos, сканы 2011 г., CC BY 4.0. Карта 6 по изданию J. Lagerstedt, Hanko 2016, PDF 103. Привязка по печатной сетке.',fontsize=8.7,color=grey)
    fig.savefig(F/'tracks.jpg',dpi=165,pil_kwargs={'quality':90});plt.close(fig)
    fig,ax=plt.subplots(2,3,figsize=(12,9.55))
    fig.subplots_adjust(left=.026,right=.978,bottom=.105,top=.839,hspace=.17,wspace=.043)
    fig.text(.028,.944,'Длинные углубления в Оякюла',fontsize=20,weight=730,color=dk)
    fig.text(.028,.905,'Слева и в центре один и тот же рельеф. Справа проверка видимости при плотности около 0,48 точки грунта на м².',fontsize=10.4,color=grey)
    for i,k in enumerate(('N','Ю')):
        z=cropped(k,2021)
        zz=cutgrid(k,2021,.48,1)[0]
        u={s:v[48:-48,48:-48]for s,v in zip(('g','bank','nat'),prep(zz))}
        p='Север'if k=='N'else 'Юг'
        for a,w,t,f in zip(ax[i],[z,z,u],[p+'   ·   исходная плотность','Сопоставление с дорогами','Прореженная съёмка'],['','путь','путь']):
            layer(a,k,w,f);a.set_title(t,loc='left',pad=6,weight=660,color=dk,fontsize=11)
    fig.text(.026,.06,'Малиновым показаны понижения с бортами от 20 см, размах от 20 м. Оранжевым — оси дорог и троп ETAK.',fontsize=10.5,color=dk)
    fig.text(.026,.03,'280 × 280 м. Север вверху. На правых фрагментах показано первое из десяти прореживаний. Maa- ja Ruumiamet, LAZ 2021, ETAK.',fontsize=9.3,color=grey)
    fig.savefig(F/'tracks-oj.jpg',dpi=172,pil_kwargs={'quality':91});plt.close(fig)
if __name__=='__main__':plates()
