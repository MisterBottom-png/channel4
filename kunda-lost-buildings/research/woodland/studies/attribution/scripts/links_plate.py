"""Две шкалы, весь набор пар и наиболее привлекательная пара."""
from links import *
from way_figure import blue,red,dk,grey,gold,LinearSegmentedColormap,plt,Line2D
import matplotlib.patheffects as pe
def paint(ax,f,ctr,w,k,ttl,rg=.78):
    h=f['h'];u=ndi.gaussian_filter(h,27)
    cm=LinearSegmentedColormap.from_list('relief',['#2d5366','#97b4bd','#f2f1e8','#ccb599','#ab8055'])
    off=np.array([640000,6598000])
    ax.imshow(h-u,extent=[*(f['e'][[0,-1]]-off[0]),*(f['n'][[0,-1]]-off[1])],
              cmap=cm,vmin=-rg,vmax=rg,origin='lower')
    for a,v in ods:
        if a['etak_id'] in [5063426,5107095,5063430]:
            ax.plot(*(np.array(v.coords)-off).T,color=grey,lw=2,ls='--'if k==1 else '-')
    ax.set(xlim=(ctr[0]-w,ctr[0]+w),ylim=(ctr[1]-.72*w,ctr[1]+.72*w))
    ax.set_title(ttl,loc='left',size=13,color=dk,fontweight='bold',pad=10)
    if not k:
        for i,j in enumerate(d.argmin(0)):
            p,q=xy[N[j]]-off,xy[L[i]]-off
            ax.plot(*np.stack([p,q]).T,color=red,lw=1.65)
        for key in wn:
            u=xy[key]-off
            x,y=dict(N4=(-10,-6),L2=(-4,-10),L3=(0,-10),L7=(-10,-8),L4=(2,6),
                      N6=(-5,-11),N8=(-12,-8),L8=(4,4),L9=(3,-9)).get(key,(-6,6))
            cc=blue if key in N else red
            ax.scatter(*u,c=cc,s=20,edgecolors='w',linewidths=.5)
            ax.text(*[u[0]+x,u[1]+y],key,color=cc,weight='bold',size=10,
                    path_effects=[pe.withStroke(linewidth=2.2,foreground='#f7f5ea')])
    else:
        a=xy['N3']-off;b0=xy['L2']-off
        ax.plot(*np.stack([a,b0]).T,color=dk,ls=':',lw=1.8)
        row=next(r for r in dt('links')if r['year']=='2021'and r['N']=='N3'and r['L']=='L2'and r['method']=='TIN')
        for t,dd,x,cc in [('N_low','hit1_m',a,blue),('L_low','hit2_m',b0,red)]:
            v=x+unit(float(row[t]))*float(row[dd])
            ax.plot(*np.stack([x,v]).T,color=cc,lw=2.7)
            ax.scatter(*v,c=cc,s=50,edgecolors='w',linewidths=.9,zorder=6)
        for name,u,delta,c in [('N3',a,[5,-1],blue),('L2',b0,[-10,1],red)]:
            ax.text(*(u+delta),name,color=c,size=14,weight='bold')
        ax.text(360,349,'2,79 м',size=11,color=dk,weight='bold')
        ax.annotate('',xy=[382,348],xytext=[370,349],arrowprops={'color':dk,'arrowstyle':'->'})
    ax.tick_params(labelsize=9)
def grid(ax):
    ax.imshow(d,cmap='Blues_r',vmin=-8,vmax=165,aspect='auto')
    ax.set_xticks(np.arange(len(L)),L);ax.set_yticks(np.arange(len(N)),N)
    ax.set_title('Расстояние между центрами, м',loc='left',size=13,fontweight='bold',color=dk,pad=10)
    ax.tick_params(length=0,pad=6)
    for i,j in itertools.product(range(9),repeat=2):
        fmt={'weight':'bold','bbox':dict(boxstyle='round,pad=.2',fc='#ffe2a8',lw=0)} if i==d[:,j].argmin()else{}
        ax.text(j,i,str(int(round(d[i,j]))),ha='center',va='center',color=dk if fmt or d[i,j]>77 else 'white',**fmt)
def detail(ax):
    for y,c,s in [(2019,red,'--'),(2021,blue,'-')]:
        v=[r for r in dt('N3-L2')if r['start']=='N3'and r['method']=='центры'and int(r['year'])==y]
        p=np.array([[float(r[k])for k in ['along_m','z_m','left_m','right_m','to_trail_m']]for r in v])
        x,z,a,b0,g=p.T
        sub=(x>=8)&(x<=24.5)
        ax.plot(x[sub],(np.minimum(a,b0)-z)[sub]*100,label=str(y),lw=2,ls=s,color=c)
        if y==2021:ax.axvspan(x[g<2].min(),x[g<2].max(),color='#e0e5e3',alpha=.7)
    ax.set_xlim(8,24.5);ax.set_xticks(np.arange(8,25,2))
    ax.axhline(10,ls=':',lw=1.5,color=gold,label='10 см')
    ax.axhline(0,lw=.6,c=dk)
    ax.set_title('Насколько середина ниже обоих краёв, см',loc='left',size=13,fontweight='bold',color=dk,pad=10)
    ax.set_xlabel('От центра N3 в сторону L2, м')
    ax.legend(loc='lower center',ncol=3,fontsize=9)
    ax.set_ylim(-45,40);ax.text(16.4,32,'тропа ±2 м',ha='center',color=grey,size=10)
def run():
    m=smooth(area('N',2021))
    fig,ax=plt.subplots(2,2,figsize=(14,11),gridspec_kw={'height_ratios':[1.25,1]})
    fig.subplots_adjust(left=.065,right=.969,bottom=.092,top=.88,wspace=.18,hspace=.22)
    paint(ax[0,0],m,[459,318],154,0,'Каждая L соединена с ближайшей N')
    paint(ax[0,1],m,[382,348],30,1,'Проекции с валов до оси тропы, 2021')
    grid(ax[1,0]);detail(ax[1,1])
    fig.text(.063,.954,'Есть ли у каждой широкой ямы своя узкая?',size=21,weight='bold',color=dk)
    fig.text(.063,.917,'Синим показаны N, рыжим L. Координаты в метрах от 640 000 / 6 598 000. Север вверху. На матрице отмечен минимум в каждом столбце.',size=11.4,color=dk)
    fig.text(.063,.018,'Maa- ja Ruumiamet, лист 598640 и тропа ETAK 5107095. Справа внизу сравнение линии центров с двумя полосами в 1,6–3 м от неё.',size=10,color=grey)
    fig.savefig(F/'links.png',dpi=151)
if __name__=='__main__':run()
