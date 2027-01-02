"""Чистые фрагменты 1961/1970 и наложения в общем масштабе. Окно 760×310 м."""
from powerline import *
def plate():
    m={k:dict(variants(k,141951))['все'] for k in (61,70)}
    tower={61:np.array([637,460]),70:np.array([590,452])}
    south={61:np.array([[2,559],[224,522],[637,447],[846,414]]),
           70:np.array([[0,553],[590,452],[803,414]])}
    tab=[]
    for p in (61,70):
        for q in (141951,227887,40245):
            for u,mm in variants(p,q):
                tr=apply(tower[p],mm)
                d=np.linalg.norm(tr-local(trafo.coords[0]))
                s=LineString(apply(south[p],mm)).distance(Point(G))
                tab.append([p,q,u,*tr,d,np.linalg.norm(tr-G),s])
    out('power-south.csv',tab,'sheet photo variant x y turn_to_trafo_m turn_to_G_m wire_to_G_m')
    fig=plt.figure(figsize=(15.4,11.55),facecolor=paper)
    fig.text(.028,.951,'G  /  Где шла линия к ферме',size=23,weight='bold',color=ink)
    fig.text(.028,.917,'Оя • Эстония     |     Север вверху     |     Слева — содержание источников. Справа — привязка, которую можно проверить.',size=12,color=ink)
    left,bottom,w,h=10,204,760,310
    bg={k:crop(k,left,bottom,w,h,.5)for k in (61,70,141951)}
    for j,(k,s,u)in enumerate([(61,'1961   /   o3517gb  ·  1:25 000','Первая линия у G. Юго-восточнее — другая'),
                           (70,'1970   /   С5927Ав3  ·  1:10 000','Поворот ветки южнее дороги, ближе к трансформатору'),
                           (141951,'1959   /   V-2420  ·  № 141951','Два изображения сети на одном снимке')]):
        for i in [0,1]:
            a=scene(fig,[.026+i*.485,.647-j*.274,.462,.234],s if i==0 else u)
            a.set_aspect('equal')
            a.imshow(bg[k],cmap='gray',vmin=0,vmax=255,extent=(left,left+w,bottom+h,bottom))
            if i==1:
                if k==141951:M=np.eye(3)
                else:M=inv(m[k])
                for p,color in [(61,'#aa2011'),(70,'#0e5c95')]:
                    if k not in (p,141951):continue
                    V=m[p]@M
                    def stroke(points,col,style='-',lw=1.95):
                        a.plot(*apply(points,V).T,ls=style,lw=lw,color=col,path_effects=[withStroke(foreground='white',linewidth=lw+1.6)])
                    stroke(wires[p][:3]if p==61 else wires[p],color)
                    if k!=141951:stroke(south[p],teal,'--',1.8)
                    a.scatter(*apply(tower[p],V),s=53,c=color,marker='s',edgecolor='white',zorder=8)
                for pos,txt,delta0 in [(G,'G',[0,-34]),(local(trafo.coords[0]),'Т',[0,31])]:
                    pos=apply(pos,M)
                    if txt=='G':
                        a.add_patch(Circle(pos,21,ec=ink,fc='none',ls='--',linewidth=1.25,zorder=6))
                        a.plot(*pos,'o',mec=ink,mfc=warm,ms=6.5,zorder=9)
                    else:a.plot(*pos,'^',mec=ink,mfc=warm,ms=8,zorder=9)
                    label(a,*(pos+delta0),txt,ink,sz=11)
                for idx,txt in [(0,'Пюхалепику'),(2,'Тийги')]:
                    label(a,*(np.array(marks[k][idx])+[0,-29]),txt,ink,sz=10)
                a.plot([29,129],[489,489],color=ink,lw=3,path_effects=[withStroke(foreground='white',linewidth=6)])
                label(a,78,474,'100 м',sz=9)
            lim(a,left,bottom,w,h)
    fig.text(.026,.067,'Красная и синяя линии — чтение карты 1961 и 1970 годов. Зелёный пунктир — южная линия. Квадраты — будка и узел.',size=11,color=ink)
    fig.text(.026,.043,'G — центр выемки. Круг 21 м показывает порядок ошибки совмещения двух листов со снимком. Т — трансформатор по ETAK.',size=11,color=ink)
    fig.text(.026,.019,'Maa- ja Ruumiamet  ·  Fotoladu  ·  Отклонения на отдельных ориентирах достигают 44 м. Линии условные, даты съёмки и издания различаются.',size=10,color=ink)
    fig.savefig(F/'power.jpg',dpi=145,pil_kwargs={'quality':91},facecolor=paper)
if __name__=='__main__':plate()
