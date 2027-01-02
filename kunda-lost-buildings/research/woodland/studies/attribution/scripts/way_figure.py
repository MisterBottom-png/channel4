"""Карта промеров и неизменные сечения двух съёмок. Весь ход расчёта в CSV."""
from way import *
from ditch import places,east
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
from matplotlib.lines import Line2D
blue='#135771';red='#bd4c23';dk='#182c36';grey='#637678';gold='#996312'
def pathof(r):
    k=r['id'];c=loc[k]+[float(r['east']),float(r['north'])]
    t=float(r['face']);d=float(r['length'])
    o=tuple(float(r[u])for u in ('R','bend','begin'))
    p,b=families(c,t,[o])
    j=np.searchsorted(run,d-.001)+1
    return p[0,:j],b[0,:j],run[:j]
def tran():
    a=[r for r in dt('transit')if r['year']=='2021'and r['source']=='2019']
    return {k:next(r for r in a if r['id']==k and r['model']==('дуга'if k in ['L7','M3']else'прямая'))for k in L+['M3']}
def draw(ax,m,tab):
    h=m['h'];g=h-ndi.gaussian_filter(h,27)
    cm=LinearSegmentedColormap.from_list('relief',['#2d5366','#97b4bd','#f2f1e8','#ccb599','#ab8055'])
    off=np.array([640000,6598000])
    ax.imshow(g,extent=[*(m['e'][[0,-1]]-off[0]),*(m['n'][[0,-1]]-off[1])],
              cmap=cm,vmin=-.65,vmax=.65,origin='lower')
    for key,v in oldlines(1931).items():
        if key in ['north','track']:
            ax.plot(*(np.array(v.coords)-off).T,color=gold,lw=1.5,ls='--')
    for a,v in roads():
        if a['etak_id'] in [5063426,5107095,5063430]:
            ax.plot(*(np.array(v.coords)-off).T,color=grey,lw=2)
    for k in L+['M3']:
        p,b,u=pathof(tab[k])
        ax.plot(*(p-off).T,lw=2,color=red)
        if k in ['L7','M3']:
            s0=p[8];z=np.stack([s0,s0+unit(b[8])*40])
            ax.plot(*(z-off).T,color=red,lw=1.4,ls=':')
    for k in N+L+['M3']:
        offset=(-4,6)if k in ['L1','L2','L4','L5','L6','L7','L8','M3']else(-4,-9)
        if k=='L2':offset=(-15,4)
        if k=='L3':offset=(-6,-12)
        if k=='L5':offset=(-17,2)
        if k=='L7':offset=(-15,-7)
        if k=='N6':offset=(-4,-11)
        if k=='L9':offset=(4,-8)
        ax.text(*(loc[k]-off+offset),k if k!='M3'else '№ 3',size=10,weight='bold',color=blue if k in N else dk)
    ax.set(xlim=(322,632),ylim=(195,452),xlabel='Восток от 640 000 м',ylabel='Север от 6 598 000 м')
    ax.tick_params(labelsize=9)
    ax.set_title('Дно и ближайший путь',loc='left',size=14,weight='bold',color=dk)
    ax.legend(handles=[Line2D([],[],c=red,lw=2,label='Расчёт'),Line2D([],[],c=grey,lw=2,label='ETAK'),
                       Line2D([],[],c=gold,ls='--',label='План 1931 г.')],loc='upper left',ncol=3,fontsize=9)
def profiles():
    by={y:smooth(area('N',y))for y in years}
    rs=tran()
    fig=plt.figure(figsize=(14,11))
    main=fig.add_gridspec(12,2,wspace=.24,hspace=1.15,left=.069,right=.975,bottom=.092,top=.88,width_ratios=[1.13,1.0])
    draw(fig.add_subplot(main[:8,0]),by[2021],rs)
    rows=[]
    for i,k in enumerate(['L1','L6','L2','L4','L7','M3']):
        r=rs[k]
        ax=fig.add_subplot(main[2*i:2*i+2,1])
        p,b,s0=pathof(r)
        for y in (2021,2019):
            q=p[:,None,:]+np.array([-.71,.71])[None,:,None]*unit(b+90).T[:,None,:]
            v=surface(by[y],q)
            gap=surface(by[y],q,'near')
            ref=np.mean(v[-1])
            z=v-ref
            if y==2021:
                ax.fill_between(s0,z.min(1),z.max(1),color=blue,alpha=.27)
                ax.plot(s0,z.mean(1),color=blue,lw=2)
            else:ax.plot(s0,z.mean(1),c=red,ls='--',lw=1.25)
            for x0,a,bb,dd in zip(s0,v[:,0],v[:,1],gap):
                rows.append([k,y,x0,a,bb,ref,max(dd)])
        ax.set_xlim(-2,44);ax.set_ylim(-1.06,.31)
        ax.set_yticks([-1,-.5,0]);ax.tick_params(labelsize=9)
        ax.axvline(0,color=dk,lw=.7)
        ax.axhline(0,color=dk,lw=.6)
        ax.grid(axis='x',alpha=.21)
        mode='поворот'if k in ['L7','M3']else'прямая'
        title=k if k!='M3'else '№ 3'
        ax.set_title(f'{title}   ·   {mode}   ·   {float(r["length"]):.1f} м'.replace('.',','),loc='left',size=11,color=dk,weight='bold')
        if i<2:ax.text(float(r['length'])-5.8,-.81,'канава',color=red,ha='center',fontsize=9)
        if i==0:ax.legend(handles=[Line2D([],[],color=blue,label='2021'),Line2D([],[],color=red,ls='--',label='2019')],
                           loc='center right',fontsize=9)
    ax.set_xlabel('От середины базы до оси пути, м')
    for i,k in enumerate(['L1','L6']):
        ax=fig.add_subplot(main[8+i*2:10+i*2,0])
        for yy,col in [('2009_tava',gold),('2013_tava',grey),('2021_madal',blue)]:
            v=[q for q in dt('ditch-section')if q['id']==k and q['series']==yy]
            x=np.array([float(q['west_m'])for q in v]);h=np.array([float(q['z_m'])for q in v])
            ax.plot(x,h-h[0],label=yy[:4],lw=2,c=col)
        ax.set_title(k+'   ·   к западу от оси дороги 17170',loc='left',size=11,color=dk,weight='bold')
        ax.set_xlim(0,13);ax.set_ylim(-.64,.25)
        ax.tick_params(labelsize=9);ax.grid(alpha=.21)
        if not i:ax.legend(loc='lower right',ncol=3,fontsize=8)
        if i:ax.set_xlabel('От оси дороги, м')
    fig.text(.069,.95,'Можно ли было подъехать к узким выемкам?',weight='bold',size=21,color=dk)
    fig.text(.069,.914,'Справа показаны высоты в метрах относительно оси пути. Полоса между колёсами дана для условной колеи 1,42 м.',size=12,color=dk)
    fig.text(.069,.018,'Рельеф Maa- ja Ruumiamet, лист 598640. Подбор начала по 2019 г.  № 3 — контроль вне L. Пунктир от выемок — продолжение без поворота.',size=10,color=grey)
    fig.savefig(F/'access.png',dpi=151)
    out('access-section.csv',rows,'id year from_centre_m left_m right_m road_m support_m')
if __name__=='__main__':profiles()
