"""Направления на месте и на фоне сетей двух эпох. Стрелки начинаютcя в яме и не обозначают проходы."""
from aims import *
from way_figure import blue,red,dk,grey,gold,LinearSegmentedColormap,plt,Line2D
import matplotlib.patheffects as pe
halo=[pe.withStroke(linewidth=2.7,foreground='#ffffff')]
def panel(ax,site):
    small=site=='S'
    base=np.array([640883.,6597790.])if small else np.array([640461.,6598312.])
    radius=129
    ids0=S if small else N+L
    f=smooth(area(site,2021));g=f['h']-ndi.gaussian_filter(f['h'],28)
    cm=LinearSegmentedColormap.from_list('relief',['#7e9095','#c6cecb','#f5f4ed','#d3c5a6','#a59688'])
    ax.imshow(g,extent=[*(f['e'][[0,-1]]-base[0]),*(f['n'][[0,-1]]-base[1])],origin='lower',vmin=-.8,vmax=.8,cmap=cm)
    nets=allroads(not small)
    if small:
        from cross31 import comb
        nets["1931"]=comb()
    recent='#397369'
    for k,color,style,lw in [('ETAK',recent,'-',1.6),('1931',gold,'--',2.4)]:
        for _,geom in nets[k]:
            if geom.distance(Point(base))>202:continue
            ax.plot(*(np.asarray(geom.coords)-base).T,color=color,lw=lw,ls=style)
    if not small:
        g0=parts(True)['квартал 1931'][0][1]
        ax.plot(*(np.asarray(g0.coords)-base).T,color='#77708b',lw=1.6,ls='-.')
    for k,th in zip(ids0,headings(ids0,2021,'1м')):
        x=xy[k]-base
        color=red if k in L else blue if k in N else '#804986'
        p=x+unit(th)*17.
        ax.scatter(*x,s=25,ec='white',fc=color,zorder=4)
        ax.annotate('',p,x,arrowprops=dict(arrowstyle='-|>',mutation_scale=15,color=color,lw=1.9,shrinkB=0,path_effects=halo))
        d=-unit(th)*10
        if k in ['L3','N6']:d=[-3,10]if k=='N6'else[-1,-10]
        if k in ['L2','L4','L5','N8','L7']:d={'L2':[-7,-9],'L5':[1,-10],'L4':[11,1],'N8':[-8,8],'L7':[-10,-4]}[k]
        ax.text(*(x+d),k,ha='center',va='center',color=color,size=10,weight='bold',path_effects=halo)
    ax.plot([-116,-76],[-119,-119],lw=3,color=dk,path_effects=halo)
    ax.text(-72,-119,'40 м',color=dk,va='center',size=10,path_effects=halo)
    ax.set(xlim=(-radius,radius),ylim=(-radius,radius))
    ax.set_axis_off()
def plot():
    fig=plt.figure(figsize=(14,9.1))
    fig.text(.04,.927,'К какой дороге обращён низкий край',fontsize=23,color=dk,weight='bold')
    fig.text(.04,.871,'Каждая стрелка показывает самый низкий выход из ямы для полосы шириной 1 м. Длина стрелок условна.',fontsize=13.1,color=grey)
    for i,site in enumerate('NS'):
        ax=fig.add_axes([.035+.481*i,.128,.449,.659]);panel(ax,site)
        ax.set_title('Север   /   N и L'if not i else 'Юг   /   A–F',fontsize=15,loc='left',pad=10,color=dk,weight='bold')
    fig.legend(handles=[Line2D([0],[0],ls=s,lw=2.2,color=c,label=k)for k,c,s in
                [('Пути по ETAK','#397369','-'),('Пути на плане с правками',gold,'--'),('Раздел кварталов 76 и 77','#77708b','-.')]],
                loc='center',bbox_to_anchor=(.5,.090),ncol=3,fontsize=12,frameon=False)
    fig.text(.04,.028,'Север вверху. Рельеф и дороги по Maa- ja Ruumiamet. План лесничества, ERA.63.29.481, с правками до 1945 г.',fontsize=11.6,color=grey)
    fig.savefig(F/'aims.jpg',dpi=180,pil_kwargs=dict(quality=94,subsampling=0))
if __name__=='__main__':plot()
