"""Два одинаковых окна, локальные детали, даты изменений. Шаг 20 см, север вверху."""
from area_labels import *
from rows_test import known
from way_figure import blue,red,dk,grey,gold,LinearSegmentedColormap,plt,Line2D
import matplotlib.patheffects as pe
from matplotlib.patches import Circle
halo=[pe.withStroke(linewidth=2.7,foreground='#fffefa')]
def shade(ax,s,c,r,h):
    f=pieces(s,2019);v=area(s,2019)
    i=np.where(abs(v['e']-c[0])<=r+4)[0]
    j=np.where(abs(v['n']-c[1])<=h+4)[0]
    g=f['g'][np.ix_(j,i)]
    z=v['z'][np.ix_(j,i)]
    small=ndi.gaussian_filter(z,.75)-ndi.gaussian_filter(z,3.8)
    cm=LinearSegmentedColormap.from_list('relief',['#133f54','#91b1bf','#f0f0e9','#d7bb9c','#964217'])
    ax.imshow(g*.35+small*1.35,cmap=cm,extent=[v['e'][i[0]]-c[0]-.1,v['e'][i[-1]]-c[0]+.1,
                      v['n'][j[0]]-c[1]-.1,v['n'][j[-1]]-c[1]+.1],origin='lower',vmin=-.38,vmax=.38)
    ax.set(xlim=(-r,r),ylim=(-h,h));ax.set_axis_off()
    d=40 if r>50 else 10
    x=-r+.045*2*r;y=-h+.065*2*h
    ax.plot([x,x+d],[y,y],color=dk,lw=2.7,path_effects=halo)
    ax.text(x+d+1*r/80,y,f'{d} м',color=dk,va='center',fontsize=10,path_effects=halo)
def top(ax,s):
    c=centers[s];shade(ax,s,c,125,125)
    for i,r in enumerate(dt('area-matches'),2):
        if float(r['focus'])>125 or r['site']!=s or r['level']!='0.22':continue
        k=r['known']or f'стр.{i}'
        x,y=xyz(r,'E','N')-c
        good=r['L_min5']=='1'
        other=r['broad']=='1'
        if not (good or other or k in ['L4','стр.376','T67','стр.1020','стр.1037','стр.1049']):continue
        color=red if good else blue if other else dk
        ax.add_patch(Circle((x,y),7.3,lw=1.6,edgecolor=color,fill=False,ls='-'if good or other else '--'))
        u,v=(-10,0)if x>97 else(10,0)
        if k in ['L5','L7','T68','C','F','A']:u=-10
        if k in ['L3','N8','N9','N6']:u,v=0,-12
        if k in ['N4','L4','B','E','L2']:u,v=0,12
        if k in ['L8']:u,v=-10,0
        if k in ['T66','стр.1049']:u,v=-10,3
        ax.text(x+u,y+v,k.split('.')[-1],fontsize=10,va='center',
          ha='right'if u<0 else'left'if u>0 else'center',fontweight='bold',color=color,path_effects=halo)
    ax.set_title('Север   /   11 узких, 11 широких' if s=='N' else 'Юг   /   0 узких, 8 широких',loc='left',
                 color=dk,pad=10,fontweight='bold',fontsize=16)
def detail(ax,c,s,labels):
    shade(ax,s,c,36,19)
    for k,u,v in labels:
        a=k if type(k)==str else 'стр.'+str(k)
        x,y=known[a]-c
        ax.annotate(str(k),(x,y),xytext=(x+u,y+v),color=dk,fontsize=11,weight='bold',path_effects=halo,ha='center',va='center',
           arrowprops=dict(arrowstyle='-',lw=1.2,color=dk,patchA=None,shrinkA=9,shrinkB=8,path_effects=halo))
def draw():
    fig=plt.figure(figsize=(14,13.3))
    fig.text(.04,.956,'Сколько ям пропущено при первом отборе',fontsize=24,weight='bold',color=dk)
    fig.text(.04,.923,'Квадраты 250 × 250 м. Одни правила для обеих съёмок. Контур на 22 см ниже местного фона.',color=grey,fontsize=14)
    for s,x in zip('NS',[.04,.516]):
        top(fig.add_axes([x,.397,.444,.47]),s)
    lab=[Line2D([0],[0],color=c,linestyle=l,lw=2,label=t)for c,l,t in [(red,'-','узкая'),(blue,'-','широкая'),(dk,'--','спорные и близкие к порогу')]]
    fig.legend(handles=lab,ncol=3,loc='center',bbox_to_anchor=(.5,.373),fontsize=12,frameon=False)
    ax=fig.add_axes([.04,.08,.444,.253])
    detail(ax,xy['L8']+[-4,2],'N',[('L8',9,0),(433,-9,4)])
    ax.set_title('У L8   /   параллельная выемка 433',loc='left',color=dk,fontweight='bold',fontsize=15,pad=8)
    ax=fig.add_axes([.516,.08,.444,.253])
    detail(ax,xy['F']+[7,0],'S',[('F',-9,-6),(1024,-8,2),(1036,7,9),(1037,5,8),(1043,8,-1)])
    ax.set_title('У F   /   борозда 1036 изменилась после 2014 г.',loc='left',color=dk,fontweight='bold',fontsize=14,pad=8)
    fig.text(.04,.049,'Числа без букв обозначают строки area-matches.csv. Пунктиром отмечены отдельные случаи для проверки.',fontsize=12,color=dk)
    fig.text(.04,.025,'Maa- ja Ruumiamet, 2019. Синим выделены углубления, охрой возвышения. Мелкий рельеф усилен. Север вверху.',fontsize=11.6,color=grey)
    fig.savefig(F/'area.jpg',dpi=180,pil_kwargs=dict(quality=94,subsampling=0))
if __name__=='__main__':draw()
