"""F и соседи. Одинаковая геопривязка отметок и сечения."""
from area_plate import shade,halo,Line2D,plt,dk,grey,blue,red,gold
from along_f import *
import matplotlib as mpl
def plot():
    fig=plt.figure(figsize=(14,10.6))
    def title(x,y,t,z=14):fig.text(x,y,t,fontsize=z,color=dk,weight='bold')
    title(.037,.94,'F, малая яма и T68',26)
    fig.text(.037,.895,'Три понижения почти на одной прямой. Между ними остаются два поднятых участка.',color=grey,fontsize=15)
    title(.037,.84,'Чем меняет картину T68')
    title(.506,.84,'Края ям и линия проверки')
    a=fig.add_axes([.037,.442,.426,.376])
    c=np.array([640891.,6597764.])
    shade(a,'S',c,163,109)
    for r in dt('family-tree'):
        if r['sample']!='юг'or 'T51'in [r['x'],r['y']]:continue
        p,q=known[r['x']]-c,known[r['y']]-c
        col=red if 'T68'in [r['x'],r['y']] else blue
        a.plot(*np.array([p,q]).T,c=col,lw=1.6,path_effects=halo,zorder=3)
        label={'T68':-7,'T66':-6,'E':-4}.get(r['y'],6)
        a.text(*((p+q)*.5+[label,1]),str(round(float(r['dist']))),size=10,ha='center',color=col,path_effects=halo)
    for k in S+['G','T66','T67','T68']:
        p=known[k]-c
        a.scatter(*p,s=28,color=dk,zorder=5,ec='white',linewidth=.75)
        off={'T68':[-15,5],'F':[-10,-6],'T67':[0,-12],'G':[14,4],'B':[-10,7],'A':[9,5],'E':[7,3],'C':[-8,6]}.get(k,[14,5])
        a.text(*(p+off),k,ha='center',va='center',color=dk,weight='bold',size=11,path_effects=halo)
    a=fig.add_axes([.506,.442,.45,.376])
    c=np.array([640834.,6597732.])
    shade(a,'S',c,50,31)
    p=xy['F']-c
    a.plot(*np.array([p+unit(318)*19,p+unit(318)*38]).T,color='#db5222',lw=10,alpha=.4)
    a.plot(*np.array([p,p+unit(318)*58]).T,color=red,lw=1.5,ls='--',path_effects=halo)
    for k,th,dx,dy in [('F',318,6,-3),('T68',40,-7,4),('стр.1024',0,8,2)]:
        u=known[k]-c
        a.text(*(u+[dx,dy]),k if th else '1024',color=dk,size=12,weight='bold',path_effects=halo,ha='center')
        if th:
            a.annotate('',u+unit(th)*9,u,arrowprops=dict(arrowstyle='-|>',mutation_scale=16,color=blue,lw=2,shrinkB=0,path_effects=halo))
    a.set(xlim=(-50,50),ylim=(-32,32))
    fig.text(.038,.42,'Кратчайшие связи по прямой. Длины в метрах.',color=grey,fontsize=12)
    fig.text(.506,.42,'Стрелки показывают низкие стороны. Оранжевый участок 19–38 м.',color=grey,fontsize=11.6)
    title(.037,.347,'Сечение по направлению 318° от точки F на карте')
    a=fig.add_axes([.088,.118,.854,.188])
    a.axvspan(19.,38.,color='#fbebd9');a.axhline(0,color='#98aaa9',lw=1,ls='--')
    for y,col in [(2019,blue),(2021,red)]:
        dat=np.array([[float(r[j])for j in ('position','lower')]for r in dt('corridor-series')if r['method']=='из каталога'and int(r['year'])==y])
        a.plot(*dat.T,c=col,lw=2,label=str(y))
    for x,label in [(1,'F'),(15.6,'1024'),(41.1,'Дорога'),(53,'Край T68')]:
        a.axvline(x,color='#b5bdbd',lw=.8);a.text(x,.76,label,ha='center',color=dk,size=11,weight='bold',path_effects=halo)
    a.text(28.5,-.97,'Нет сплошной канавы',color=dk,ha='center',size=12)
    a.set(xlim=(-1.5,61),ylim=(-1.6,1.),ylabel='Высота над местным фоном, м',xlabel='Расстояние от F, м')
    a.tick_params(labelsize=11);a.grid(axis='y',color='#d9dfdf',alpha=.5)
    a.spines[['top','right']].set_visible(False)
    a.legend(loc='lower right',ncol=2,frameon=False)
    fig.text(.038,.026,'Верхние карты ориентированы на север. Сечение по медиане метровой полосы. Maa- ja Ruumiamet, LAZ 597640.',fontsize=11,color=grey)
    fig.savefig(F/'family.jpg',dpi=180,pil_kwargs=dict(quality=94,subsampling=0))
if __name__=='__main__':plot()
