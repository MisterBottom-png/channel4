"""Одинаково масштабированные архивные вырезки. Лазерные контуры показаны только справа."""
from tones import *
from photo_mark import raw,rectify
from sections import plt,red,ink,blue,teal,getgrid,X,Y
from matplotlib.patches import Circle
from matplotlib import patheffects as pe
def panel(fig,gs,rr,cc,k,src,center,width,height,which,uncert,tag):
    a=fig.add_subplot(gs[rr,cc]);l,t=center-[width/2,height/2]
    frame=rectify(src,mat(k,'H'),(l,t,l+width,t+height),min(width/580,.4))
    a.imshow(frame,cmap='gray',vmin=0,vmax=255,extent=(l,l+width,t+height,t))
    a.set(xlim=(l,l+width),ylim=(t+height,t))
    a.set_axis_off()
    if tag:a.set_title(tag,color=ink,size=9,pad=3,loc='left',weight='bold')
    if cc%2==0:return
    for i in which:
        x,y=pos[i];key=ids[i]
        col='#ffb74a' if key.startswith('L')else '#4be6cc'if key.startswith('N')else '#f8bf58'
        a.add_patch(Circle((x,y),uncert,linestyle=(0,(3,3)),edgecolor='#ffffff',lw=.72,facecolor='none',alpha=.83))
        g=getgrid(key,2021)['g']
        # Только контур, соединённый с центром.
        from ground import domain
        a.contour(X+x,y-Y,domain(g).astype(float),levels=[.5],colors=[col],linewidths=[1.25])
        if i!=24:
            a.annotate(key,(x,y),xytext=(0,4),textcoords='offset points',ha='center',color=col,fontsize=6.9,fontweight='bold',path_effects=[pe.withStroke(linewidth=1.95,foreground='#071520')])
        if i==24 and k in [141950,141951]:
            for r in dt('photo-spot-G'):
                if int(r['frame'])==k and r['sign']=='1' and float(r['scale_dm'])==80 and float(r['distance'])<=10:
                    a.scatter(*es([float(r['e']),float(r['n'])]),s=35,color='#35e2f5',marker='+')
    bar=20 if width<200 else 50
    a.plot([l+.07*width,l+.07*width+bar],[t+.91*height]*2,lw=2,color='white',path_effects=[pe.withStroke(linewidth=4,foreground=ink)])
    a.text(l+.07*width,t+.865*height,str(bar)+' м',color='white',size=7,fontweight='bold',path_effects=[pe.withStroke(linewidth=1.6,foreground=ink)])
def run():
    def page(top,text,foot,n=5):
        fig=plt.figure(figsize=(13,13.2 if n==5 else 11.6))
        fig.text(.04,.958,top,color=ink,size=19,weight='bold')
        fig.text(.04,.924,text,color=ink,size=10.6)
        fig.text(.04,.028,foot,color=ink,size=9,linespacing=1.6)
        return fig,fig.add_gridspec(n,4,left=.035,right=.965,top=.886,bottom=.086,hspace=.22,wspace=.045)
    f,g=page('Участок G на архивных снимках','В каждой паре слева фрагмент без разметки, справа то же место с лазерным контуром G за 2021 год. Крест обозначает максимум светлого пятна.',
            'Maa- ja Ruumiamet / Fotoladu   ·   Стороны вырезки 106 × 71 м   ·   Север вверху. Пунктир в 12 м от G показывает порядок ошибки на юге.\nОн не ограничивает все смещения. Контрольная постройка на последней паре приведена в том же масштабе.')
    a,b=page('Видимость северной и южной групп','Слева в каждой паре фрагмент без разметки. Справа контуры 2021 года на 20 см ниже местной земли. Север вверху.',
            'Maa- ja Ruumiamet / Fotoladu   ·   Окна 350 × 268 м. Пунктир в 15 м служит для сравнения. Фактическое смещение на севере может быть больше.\nПо краям снимков, особенно в 1980 году, не для каждой точки есть локальные опоры. Чёрные участки на краях не содержат сведений о земле.',4)
    stems={214644:'T-8178',214643:'T-8177',141951:'V-2420',141950:'V-2419',227887:'C464-632',181975:'KP468-26'}
    layout=[(214644,214643),(141951,141950),(227887,40148),(40149,181975),(214644,141951)]
    group=[(214644,214644),(141951,141951),(227887,227887),(40246,40245)]
    for k in stems.keys()|{40148,40149,40246,40245}:
        src=raw(k)
        label=str(info(k))+'  ·  '+stems.get(k,'LP701')+'  ·  '+str(k)
        for ri,pair in enumerate(layout):
            for m,u in enumerate(pair):
                if u!=k:continue
                center=pos[24] if ri<4 else np.array([734.5,1055.5])
                for j in (0,1):
                    panel(f,g,ri,2*m+j,k,src,center,106,71,[24]if ri<4 else [],12,label if j==0 else 'Опора у дома'if ri==4 else 'Контур G')
        for ri,pair in enumerate(group):
            for m,u in enumerate(pair):
                if u!=k:continue
                center=np.array([455.,480.]) if m==0 else np.array([890.,998.])
                for j in (0,1):
                    panel(a,b,ri,2*m+j,k,src,center,350,268,range(18)if m==0 else range(18,24),15,label if j==0 else 'Север'if m==0 else 'Юг')
        print(k,flush=True)
    for fig,name in [(f,'photo-G'),(a,'photo-north-south')]:
        fig.savefig(F/(name+'.jpg'),dpi=165,pil_kwargs={'quality':91});plt.close(fig)
if __name__=='__main__':run()
