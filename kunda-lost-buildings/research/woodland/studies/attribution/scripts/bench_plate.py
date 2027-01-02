"""Одинаковая шкала 16 фрагментов, матрица совпадений, поперечники."""
from bench_measure import planefit,load,X,Y,R,view,gf,ndi
from bench_report import *
from matplotlib.colors import LinearSegmentedColormap,TwoSlopeNorm
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D
import matplotlib
plt.rcParams.update({'font.family':'DejaVu Sans','text.color':'#142c36','axes.edgecolor':'#86928f',
                     'font.size':10,'axes.labelcolor':'#183949','xtick.color':'#45606b','ytick.color':'#45606b',
                     'axes.spines.top':False,'axes.spines.right':False})
blue='#145476';red='#b14236';brown='#985e17';green='#1d7964';grey='#68808c'
cm=LinearSegmentedColormap.from_list('профиль',['#082644','#176087','#65a5b7','#b2d8d5','#f5f4e9','#e9c691','#c38245','#974317','#582a12'])
chips=[
 ('N3_2021','N3   Оякюла'),('SK6','Скогбю 6  ·  землянка'),('KM172','Коверхар 15  ·  орудие'),('P-Jarvekula-1','Ярвекюла  ·  картофель¹'),
 ('L6_2021','L6   Оякюла'),('KV24','Коверхар 43  ·  машина'),('KM069','Коверхар 44  ·  землянка'),('SI10','Сиконумми  ·  картофель¹'),
 ('B_2021','B   Оякюла'),('F_2021','F   Оякюла'),('SK9','Скогбю 9  ·  землянка'),('702:MVP:002','Мыэдака  ·  укрытие'),
 ('G_2021','G   Оякюла'),('702:KEL:001','Юлясте  ·  погреб'),('900:KEL:001','Вооре  ·  ледник¹'),('M10-7-1.3-0.28','Модель  ·  чаша с валом')]
def landscape(k):
    z,d=load(k)
    a=gf(z,.92)
    u=planefit(a,d,10,14)[0]
    v=a-gf(z,8)
    q=np.argmin(np.where(R<=2.5,v,np.inf))
    body=ndi.label(u<-.22)[0]
    return u,d,body==body.flat[q]
def show(ax,k,title):
    u,d,body=landscape(k)
    n=TwoSlopeNorm(0,-1.7,.85)
    c=ax.imshow(u,extent=[-18.25,18.25,-18.25,18.25],origin='upper',cmap=cm,norm=n,interpolation='bilinear')
    m=meas[k,'осн']
    if measured(k,'осн'):
        ax.contour(X,Y,body.astype(float),[.5],colors='#072f49',linewidths=.65)
        size='%.1f × %.1f м   |   %.2f м'%tuple(float(m[i])for i in ('длина','ширина','глубина'))
    else:size='контур вышел из окна'
    y,x=np.nonzero(d>1.85)
    if len(y):ax.scatter(X[y,x],Y[y,x],s=4,marker='.',color='#57686b',alpha=.7,linewidth=0)
    ax.set(xlim=(-12,12),ylim=(-12,12),xticks=[],yticks=[])
    ax.set_title(title,fontsize=11.2,pad=6,loc='left',fontweight='bold',color=blue if '_2021'in k else '#213741')
    ax.text(.01,-.081,size.replace('.',','),transform=ax.transAxes,fontsize=10,color='#3a565f')
    for s in ax.spines.values():s.set_visible(False)
    ax.plot([-10,-5],[-10.25]*2,color='#142b36',lw=2.2)
    return c
def plate():
    fig,ax=plt.subplots(4,4,figsize=(12,15.2))
    fig.subplots_adjust(left=.036,right=.97,top=.916,bottom=.115,wspace=.112,hspace=.33)
    for (k,title),a in zip(chips,ax.flat):c=show(a,k,title)
    fig.text(.036,.966,'Одинаковые размеры встречаются у разных сооружений',fontsize=19,weight='bold')
    fig.text(.036,.943,'В каждом окне 24 × 24 м. Север сверху. Чёрная черта равна 5 м. Точки показывают пробелы в лазерной съёмке.',fontsize=11.3)
    ca=fig.add_axes([.036,.068,.37,.012])
    b=fig.colorbar(c,cax=ca,orientation='horizontal',ticks=[-1.7,-.85,0,.425,.85])
    b.ax.set_xticklabels(['−1,70','−0,85','0','+0,43','+0,85 м'])
    fig.text(.445,.076,'Высота от местной плоскости. Линия по ячейкам ниже −22 см.',fontsize=10.6)
    fig.text(.445,.055,'Под картой указаны длина, ширина и глубина ниже плоскости.',fontsize=10.6)
    fig.text(.036,.027,'¹ Подпись относится к участку. У ледника вход с дороги, но центр поиска сдвинут на 9 м. Идентификация условна.',fontsize=10.4,color=grey)
    fig.text(.036,.011,'Maa- ja Ruumiamet, Maanmittauslaitos, Museovirasto, EELIS. Обработка и контрольные размеры — таблица bench-measure.',fontsize=9.4,color=grey)
    fig.savefig(F/'bench.jpg',dpi=166,pil_kwargs={'quality':94});plt.close(fig)
def profiles():
    x=np.arange(-11.5,11.51,.1)
    fig,ax=plt.subplots(3,2,figsize=(11.6,8.35),sharex=True,sharey=True)
    fig.subplots_adjust(left=.066,right=.979,top=.854,bottom=.142,wspace=.09,hspace=.49)
    sets=[('N3_2021','SK6','KM172','P-Jarvekula-1'),('L6_2021','KV24','KM069','SI10'),('G_2021','702:KEL:001','F_2021','B_2021')]
    for i,items in enumerate(sets):
        for j,a in enumerate(ax[i]):
            a.axhline(0,color='#9caca6',ls='--',lw=1)
            for k,cc in zip(items,[blue,red,green,brown]):
                u,d,_=landscape(k);m=meas[k,'осн']
                c=xyz(m,'cx','cy')
                az=float(m['ось'])+90*j

                ray=c+x[:,None]*unit(az)
                striped=ray[:,None,:]+np.array([-.5,0,.5])[None,:,None]*unit(az+90)
                y=np.mean(view(u,*striped.transpose(2,0,1)),axis=1)
                skip=view(d,*ray.T)>1.85
                a.plot(x,y,color=cc,lw=1,alpha=.27)
                y[skip]=np.nan
                a.plot(x,y,color=cc,lw=2.35 if k==items[0]else 1.7)
            a.set_xlim(-11,11);a.set_ylim(-2.05,1.96)
            a.set_yticks([-2,-1,0,1,2]);a.grid(alpha=.21)
            if j==0:a.set_ylabel('Высота, м')
            if not i:a.set_title(['Вдоль длинной оси','Поперёк ямы'][j],weight='bold',pad=10)
        desc=dict(chips)
        handles=[Line2D([0],[0],label=desc[k].replace('   Оякюла',''),lw=2.4,color=co)for k,co in zip(items,[blue,red,green,brown])]
        fig.legend(handles=handles,ncols=4,bbox_to_anchor=(.05,[.908,.595,.33][i]),loc='lower left',frameon=False,fontsize=9.5)
    fig.text(.05,.957,'Как меняется глубина в двух сечениях',fontsize=19,weight='bold')
    fig.text(.05,.055,'Расстояние от центра контура в метрах. Ось направлена по азимуту от 0° до 180°. Поперечник повёрнут на 90°.',fontsize=10.2)
    fig.text(.05,.029,'Средняя полоса 1 м. Бледный отрезок там, где ближайшая отметка земли дальше 1,85 м. ¹ Подпись для всего участка.',fontsize=10.2,color=grey)
    fig.savefig(F/'bench-sections.png',dpi=160);plt.close(fig)
if __name__=='__main__':plate();profiles()
