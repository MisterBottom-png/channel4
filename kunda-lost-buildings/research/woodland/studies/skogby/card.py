from traits import *
from figutil import (ink,blue,accent,teal,muted,light,bg,slate,soft,cm,fp,dec,Figure,title,plt,pe,FancyArrowPatch)
sea='#135985';rust='#aa3b18';yew='#217752'
def rot(g,t,ang):
 # horizontal axis left to right, negative y = direction of the selected side
 return transect(g,t['dx'],t['dy'],ang,-v,-u)
def draw(ax,key,g,t,angle):
 plan=rot(g,t,angle)
 ax.imshow(plan,extent=(-14.05,14.05,-14.05,14.05),origin='upper',cmap=cm,vmin=-1.8,vmax=1.15,interpolation='bilinear')
 ax.contour(u,v,plan,levels=[-1.6,-1.2,-.8,-.4,.4,.8],linewidths=.85,colors=[ink],alpha=.33,linestyles='solid')
 ax.contour(u,v,plan,levels=[-.2],colors=[ink],linewidths=1.75,linestyles='solid',alpha=.93)
 ax.contour(u,v,plan,levels=[.2],colors=['#924c18'],linewidths=1.2,linestyles='solid',alpha=.73)
 ax.set_xlim(-10,10);ax.set_ylim(-10,10);ax.set_axis_off();ax.set_aspect('equal')
 ax.plot([-8.85,-3.85],[8.65,8.65],lw=3.3,color=ink,solid_capstyle='butt')
 ax.text(-6.35,7.23,'5 м',color=ink,fontproperties=fp('Bold'),fontsize=18,ha='center',va='bottom',path_effects=[pe.Stroke(linewidth=3,foreground=bg),pe.Normal()])
 color=sea if key.startswith('N') else rust
 ax.plot([0,0],[0,-8.8],color='white',lw=3.8,zorder=6)
 ax.plot([0,0],[0,-8.8],color=color,lw=2.1,ls=(0,(4,2)),zorder=7)
 ax.scatter(0,0,s=112,c=color,edgecolor='white',lw=2,zorder=8)
 arr=FancyArrowPatch((0,-7.3),(0,-9.6),arrowstyle='-|>',mutation_scale=23,color=color,lw=2.8,zorder=9)
 arr.set_path_effects([pe.Stroke(linewidth=5.8,foreground='white'),pe.Normal()]);ax.add_patch(arr)
def line(ax,g,t,az,color,ls='-',lw=3.4):
 x,y=through(g,(t['dx'],t['dy']),az);ax.plot(x,y,ls=ls,lw=lw,c=color,solid_capstyle='round')
def graphics():
 data=dict(np.load('grid.npz'));g={k:gf(data[k],2)for k in ['N2021','K5','K11']};P={k:desc(l)for k,l in g.items()}
 z=Figure(1260,2074,119)
 title(z,'ОЯКЮЛА    /    ХАРПАРСКОГ                                 ФОТО 9–10     •     ПРОВЕРКА','Яма N3 и землянка в Скогбю','Масштаб одинаковый. Внизу у N3 возможный вход, у № 5 известный.')
 for x,s,c in [(54,'Ниже земли','#207693'),(365,'Вал','#bb7234')]:
  z.box(x,259,34,25,c);z.text(x+48,249,s,29,ink,'Semibold')
 z.box(550,268,52,5,ink);z.text(617,249,'Контур на 20 см ниже поверхности',29,ink,'Semibold')
 for k,x,name,head,sd,clr,ang in [('N2021',50,'Кунда  ·  N3','Съёмка 2021 года','Низкая часть вала  ·  201°',sea,201),('K5',646,'Скогбю  ·  № 5','Съёмка 2011 года','Известная сторона входа  ·  СВ',rust,45)]:
  z.text(x,316,name,42,clr,'Bold');z.text(x,378,head,26,muted,'Semibold')
  draw(z.ax(x,436,563,563),k,g[k],P[k],ang)
  z.text(x+281,1010,sd,28,clr,'Bold','center',maxwidth=560)
 rows=[('Площадь внутри контура','41,8 м²','42,1 м²'),('Глубина от уровня земли','1,61 м','1,14 м'),('Вал по кругу, медиана','0,68 м','0,44 м'),('Самая низкая часть вала','0,16 м','0,01 м')]
 for j,(s,a,b) in enumerate(rows):
  y=1083+58*j;z.rule(y)
  z.text(51,y+7,s,30,ink,'Semibold')
  z.text(832,y+6,a,32,sea,'Bold','right');z.text(1203,y+6,b,32,rust,'Bold','right')
 z.rule(1315)
 z.text(50,1340,'Разрез от центра в сторону выхода',42,ink,'Bold')
 for x,s,c in [(51,'N3',sea),(260,'Скогбю № 5',rust),(625,'Скогбю № 11 с траншеей',yew)]:
  z.box(x,1434,50,6,c);z.text(x+63,1411,s,29,c,'Bold')
 ax=z.ax(160,1501,1020,251);ax.set_facecolor(bg)
 ax.set_xlim(0,9);ax.set_ylim(-1.78,.41)
 ax.set_xticks(np.arange(10));ax.set_yticks([-1.5,-1,-.5,0])
 ax.set_xticklabels([str(i) if i<9 else '9 м' for i in range(10)],fontsize=18,fontproperties=fp('Semibold'))
 ax.set_yticklabels(['−1,5 м','−1,0','−0,5','0'],fontsize=18,fontproperties=fp('Semibold'))
 ax.tick_params(length=0,pad=9,colors=muted,labelsize=18)
 for sp in ax.spines.values():sp.set_visible(False)
 ax.grid(color='#bbc7c0',lw=.8)
 ax.axhline(0,c=ink,lw=1.6)
 for k,ang,col in [('K11',45,yew),('K5',45,rust),('N2021',201,sea)]:line(ax,g[k],P[k],ang,col)
 z.text(47,1814,'У N3 примерно в 5 м от центра спуск выходит на уровень земли.',33,ink,'Bold',maxwidth=1160)
 z.text(49,1869,'У № 11 на этом расстоянии ещё виден углублённый подход.',31,ink,'Semibold',maxwidth=1160)
 z.rule(1932)
 z.text(50,1951,'Показан современный рельеф. В Финляндии точки сканирования реже. Положение',26,slate,maxwidth=1160)
 z.text(50,1989,'камеры у N3 остаётся гипотезой. Линии сечений у № 5 и № 11 направлены на СВ.',26,slate,maxwidth=1160)
 z.text(49,2030,'Maa- ja Ruumiamet  ·  NLS Finland / CSC, CC BY 4.0  ·  Museovirasto, 2018',24,teal,'Bold',maxwidth=1160)
 z.save('Kunda-N3-Skogby.png')
if __name__=='__main__':graphics()
