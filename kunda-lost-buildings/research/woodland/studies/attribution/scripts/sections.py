"""Наложение прямоугольников, разрезы и площадь под отметкой −1 м."""
from ground import *
import matplotlib as mpl
mpl.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap as LSC
ink='#172c37'; blue='#17528a'; teal='#08776b'; red='#b44225'
cm=LSC.from_list('cl',[(0,'#0c294d'),(.436,'#438bb1'),(.625,'#a5d6e5'),(.714,'#f3f3ea'),(.83,'#e1ba7d'),(1,'#963d1b')])
def make():
    m={r['id']:r for r in dt('ground-check') if r['year']=='2021'}
    fits={(r['id'],r['template']):r for r in dt('fits') if r['year']=='2021' and float(r['inset'])==0}
    fig=plt.figure(figsize=(12,13))
    fig.patch.set_facecolor('#ffffff')
    fig.text(.05,.96,'Какой след остался в грунте',fontsize=24,color=ink,weight='bold')
    fig.text(.05,.932,'Контур на 20 см ниже местного грунта • белая линия. Пунктиром показан габарит с наилучшей посадкой.',fontsize=11,color=ink)
    gr=fig.add_gridspec(4,3,left=.04,right=.96,top=.893,bottom=.103,width_ratios=[1.11,1.58,1.58],hspace=.29,wspace=.22)
    profiles=[]
    for i,(k,model,title)in enumerate([('N3','D55','сруб 3,2 × 3,2'),('L2','AA','ГАЗ-АА 4,5 × 2,5'),('F','D55','сруб 3,2 × 3,2'),('G','D32','танк 8 × 4 без съезда')]):
        r=m[k]; q=fits[k,model]
        def fl(keys,d=r):return [float(d[j])for j in keys.split()]
        g=getgrid(k,2021)['g']; v=getgrid(k,2019)['g']
        beta,=fl('bearing')
        a=fig.add_subplot(gr[i,0]);a.set_title(k+'   '+title,loc='left',size=10,weight='bold',color=ink,pad=6)
        image=a.imshow(g,extent=(-14.55,14.55,-14.55,14.55),origin='lower',cmap=cm,vmin=-2,vmax=.8)
        a.contour(X,Y,g,[-1.,-.20],colors=['#e7ebd8','white'],linestyles=[':','solid'],linewidths=[.95,1.1])
        a.set_xlim(-11,11);a.set_ylim(-11,11)
        a.text(-9.8,8,'С ↑',fontsize=8,color=ink,weight='bold')
        a.plot([-9,-4],[-9,-9],lw=2,color=ink);a.text(-6.5,-8.5,'5 м',va='bottom',ha='center',color=ink,size=8)
        a.set_xticks([]);a.set_yticks([])
        l,w,t,u,v0=fl('length width angle shiftE shiftN',q)
        P=unit(t)[:,None]*l/2*np.array([-1,1,1,-1,-1])+unit(t+90)[:,None]*w/2*np.array([1,1,-1,-1,1])+np.array([[u],[v0]])
        a.plot(*P,color='#ffdd69',lw=1.8,ls='--')
        a.plot(0,0,'+',color='white',markersize=7)
        for j,(dir0,label) in enumerate([(beta,'Продольный'),(beta+90,'Поперечный')],1):
            b=fig.add_subplot(gr[i,j]);d=np.arange(-110,111)*.1
            x,y=unit(dir0)[:,None]*d
            p1=along(g,x,y);p0=along(v,x,y)
            profiles.extend([[k,label,dir0,t,z0,z1]for t,z0,z1 in zip(d,p0,p1)])
            b.set_xlim(-11,11);b.set_ylim(-2.2,1.15);b.set_xticks([-10,-5,0,5,10]);b.set_yticks([-2,-1,0,1])
            b.axhline(0,color=ink,lw=.9)
            b.axhline(-1,color='grey',lw=.8,ls=':')
            b.fill_between(d,p1,0,where=p1<=0,interpolate=True,color='#d1e8f4')
            b.fill_between(d,p1,0,where=p1>0,interpolate=True,color='#efd7b0')
            b.plot(d,p1,color=blue,lw=2)
            b.plot(d,p0,color=red,lw=1.15,ls=(0,(4,2)))
            b.set_title(label+'  ·  '+str(round(dir0)%360)+'°',loc='left',color=ink,fontsize=11)
            b.spines[['left','bottom','right','top']].set_color('#c6d1d2');b.grid(axis='x',color='#d9e3e5',lw=.5)
            b.tick_params(colors=ink,labelsize=9)
    fig.text(.05,.065,'Относительная высота, м',color=ink,size=10)
    fig.colorbar(image,cax=fig.add_axes([.05,.043,.23,.012]),orientation='horizontal',ticks=[-2,-1.5,-1,-.5,0,.5])
    fig.text(.335,.064,'2019   ┄┄┄',color=red,fontsize=11,weight='bold')
    fig.text(.47,.064,'2021   ━━━',color=blue,fontsize=11,weight='bold')
    fig.text(.335,.037,'Оси в метрах. Разрезы через учётный центр. Высота увеличена для наглядности.',size=10,color=ink)
    fig.text(.96,.012,'Maa- ja Ruumiamet  ·  LAZ 597640 и 598640  ·  L-EST97',size=8,ha='right',color=ink)
    fig.savefig(F/'sections.png',dpi=151)
    out('profiles.csv',profiles,'id section azimuth offset_m z19_m z21_m',3)
if __name__=='__main__':make()
