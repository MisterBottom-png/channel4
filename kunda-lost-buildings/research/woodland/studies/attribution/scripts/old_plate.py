"""Пары без разметки и с разметкой. Фотоснимки лишь для рельефа и древесного покрова."""
from old_patch import *
from oblique_c import image,proj,spot
from way_figure import blue,red,dk,grey,gold,LinearSegmentedColormap,plt,Line2D
from matplotlib.patches import Circle
import matplotlib.patheffects as pe
halo=[pe.withStroke(linewidth=2.2,foreground='#ffffff')]
def raw(img):
    return img[:,:,::-1].copy()
def field(k,ax,frame,at,level=20,offset=0):
    # Показать одну и ту же часть исходных пикселей в обеих панелях, без их трансформации.
    im=raw(image(frame))
    x0,y0=np.int32(np.rint(at))
    h=im[y0-level:y0+level+1,x0-level:x0+level+1]
    ax.imshow(h,extent=[x0-level-.5,x0+level+.5,y0+level+.5,y0-level-.5],interpolation='nearest')
    ax.set_axis_off()
def plotcam():
    fig=plt.figure(figsize=(12,13))
    fig.text(.05,.957,'Яма C с двух сторон   /   16 мая 2014 года',size=22,color=dk,weight='bold')
    fig.text(.05,.92,'Без разметки',size=16,color=grey)
    fig.text(.53,.92,'С привязкой к рельефу',size=16,color=grey)
    theta=np.arange(0,360,1)
    g=getgrid('C',2021)['g']
    for i,rec in enumerate(dt('direction-oblique')):
        h=next(q for q in dt('direction-transforms') if q['frame']==rec['frame'])
        H=np.array([float(v)for k,v in h.items()if k!='frame']).reshape(3,3)
        at=proj(np.zeros(2),H)
        for j in [0,1]:
            ax=fig.add_axes([.036+.478*j,.521-.396*i,.45,.361])
            field('C',ax,'d'+rec['frame']+'.jpg',at,42)
            if j:
                x,y=proj(np.stack([X,Y],-1),H).transpose(2,0,1)
                ax.contour(x,y,np.where(domain(g,.22),g,np.maximum(g,-.2199)),levels=[-.22],linewidths=1.6,colors=['#64ffff'])
                for kk,r,c in [(cent['C'],2,'#ffb83c'),(np.zeros(2),max(float(rec['held90_m']),float(rec['stable_m'])),'white')]:
                    u=proj(kk+unit(theta).T*r,H)
                    ax.plot(*u.T,color=c,ls='--'if c=='white'else'-',lw=1.3)
                for label,b in [('Сев.',np.array([0,10])),('Вост.',np.array([10,0]))]:
                    ax.text(*proj(b,H),label,weight='bold',size=11,ha='center',va='center',color=dk,path_effects=halo)
                ax.set_xlim(round(at[0])-42.5,round(at[0])+42.5);ax.set_ylim(round(at[1])+42.5,round(at[1])-42.5)
            if j==0:
                ax.set_title('Fotoladu '+rec['frame']+'     /     '+rec['file'][11:19].replace('-',':'),loc='left',size=13,color=dk)
            else:
                ax.set_title(f"Местная проверка   {float(rec['held90_m']):.1f} м   /   90-й процентиль",loc='left',size=13,color=dk)
    fig.text(.054,.089,'Голубая линия — сечение ямы в 2021 г. на 22 см ниже фона. Жёлтый круг — проверка западного края.',size=12,color=dk)
    fig.text(.054,.061,'Пунктир — больший из двух сдвигов, на контролях и при замене опор. Абсолютная ошибка может быть выше.',size=11.6,color=grey)
    fig.text(.054,.038,'Maa- ja Ruumiamet. Исходные пиксели без выравнивания. Ракурсы и масштаб за пределами каждой пары различны.',size=11,color=grey)
    fig.savefig(F/'oblique-C.png',dpi=166);plt.close(fig)
def ortho():
    fig=plt.figure(figsize=(15,12))
    fig.text(.037,.947,'Разновременная вырубка в пределах двух групп',size=22,color=dk,weight='bold')
    fig.text(.037,.921,'Окна 44 × 44 м. Сначала исходный фрагмент, затем то же место с контуром 2021 г. Вверху север.',size=13,color=grey)
    for i,(k,x0,yn,tile)in enumerate([('N4',640325,6598410,'N3'),('C',640780,6597880,'C')]):
        g,c,a,b=define(k)
        u,v=np.rint((xy[k]-[x0,yn])*[10,-10]).astype(int)
        for j,layer in enumerate(['2013aero','2014asulad','2016mets','2018aero']):
            z=raw(image(f'{tile}-{layer}.png'))[v-220:v+220,u-220:u+220]
            for m in range(2):
                ax=fig.add_axes([.043+.237*j,.689-.407*i-.185*m,.220,.177])
                ax.imshow(z,extent=[-22,22,-22,22],interpolation='antialiased')
                if m:
                    ax.contour(X,Y,np.where(domain(g,.22),g,np.maximum(g,-.2199)),levels=[-.22],linewidths=1.2,colors=['#72faff'])
                    ax.add_patch(Circle(cent[k],2.,lw=1.2,fill=False,color='#ffc33d'))
                    ax.plot([-19,-9],[-18,-18],'white',lw=2.3);ax.text(-8,-18,'10 м',size=10,va='center',color='white')
                else:ax.set_title(k+'   /   '+layer[:4],size=14,loc='left',color=dk,weight='bold')
                ax.set_axis_off()
    fig.text(.042,.056,'Maa- ja Ruumiamet, WMS ajalooline. Жёлтым обведена часть поверхности, высота которой изменилась.',color=dk,size=12)
    fig.text(.042,.027,'Разметка ориентировочная. Контуры ям под деревьями восстановить по этим изображениям нельзя.',color=grey,size=12)
    fig.savefig(F/'trees.jpg',dpi=158,pil_kwargs=dict(quality=94));plt.close(fig)
def shifts():
    rows=dt('direction-preserved')
    fig=plt.figure(figsize=(14,9.3))
    fig.text(.045,.94,'Что изменилось на дне N4 и на краю C',size=22,color=dk,weight='bold')
    fig.text(.045,.89,'Верхний ряд показывает два круга радиусом 2 м. Внизу каждое старое отражение сравнено с 2021 годом в той же точке.',size=12,color=grey)
    for j,k in enumerate(['N4','C']):
        base=.045+.49*j
        x=cent[k];g,c,angle,b=define(k)
        ax=fig.add_axes([base+.037,.474,.348,.337])
        ax.imshow(g,cmap=LinearSegmentedColormap.from_list('relief',['#183951','#7299af','#f3f2ed','#d49262','#a74925']),
                  origin='lower',extent=[-14.55,14.55,-14.55,14.55],vmin=-1.24,vmax=1.24)
        ax.contour(X,Y,g,levels=[-.2],colors=['#ffffff'],linewidths=1.2)
        ax.add_patch(Circle(x,2.,ec=dk,facecolor='none',lw=1.4,ls='--',path_effects=halo))
        q0=[r for r in rows if r['id']==k and r['series'].startswith('2014')]
        p=np.array([xyz(r,'x','y')for r in q0]);val=np.array([float(r['delta'])for r in q0])
        ax.scatter(*p.T,18,edgecolor='#ffffff',c=np.where(val<0,blue,red),lw=.7)
        ax.set(xlim=(-9,9),ylim=(-9,9));ax.set_axis_off()
        ax.plot([-8,-3],[-7,-7],color=dk,lw=2.2,path_effects=halo)
        ax.text(-2.3,-7,'5 м',color=dk,size=10,va='center',path_effects=halo)
        ax.set_title(k+('    /    северо-запад дна' if j==0 else '    /    западная сторона'),color=dk,size=16,pad=10,weight='bold')
        ax=fig.add_axes([base+.015,.153,.397,.264])
        labels=[]
        for i,t in enumerate(dates[:7]+[dates[10]]):
            q0=[float(r['delta'])for r in rows if r['id']==k and r['series']==t]
            val=np.sort(q0)
            labels.append(('12м' if t=='2012_mets'else t[2:4]))
            if len(val)==0:continue
            u=np.array([0.]) if len(val)==1 else np.linspace(-.20,.20,len(val))
            ax.scatter(i+u,val,s=21,c=np.where(val<-.2,blue,np.where(val>.2,red,grey)),lw=.4,edgecolor='white')
            if len(val)>3:ax.plot([i-.31,i+.31],[np.median(val)]*2,color=dk,lw=2.)
        ax.axhline(0,color=dk,lw=.8);ax.set(xticks=range(8),xticklabels=labels,ylim=(-1.12,1.14),
                 yticks=[-1,-.5,0,.5,1.],xlim=(-.55,7.56))
        ax.tick_params(length=0,pad=6,colors=dk);ax.spines[:].set_visible(False)
        ax.grid(axis='y',color='#d9dfdf',lw=.8);ax.set_axisbelow(True)
        ax.set_title('В 2014 г. ниже на 64 см' if k=='N4'else'В 2014 г. выше на 48 см',loc='left',color=blue if k=='N4'else red,size=14,pad=6,weight='bold')
    fig.text(.05,.077,'По вертикали — старая отметка минус высота 2021 г., м. По горизонтали — годы, 12м означает лесную съёмку 2012 г.',size=11.5,color=dk)
    fig.text(.05,.037,'Медиана показана при четырёх и более точках. Выбор окон по 2014 г., проверка в остальных годах. Maa- ja Ruumiamet, ALS.',size=11,color=grey)
    fig.savefig(F/'patches.png',dpi=175);plt.close(fig)
if __name__=='__main__':shifts();plotcam();ortho()
