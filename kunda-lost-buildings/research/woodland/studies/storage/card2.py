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
def phone(dpi=100,out='.'):
 g=dict(np.load('grid.npz'));z=Figure(1200,2010,dpi)
 title(z,'КУНДА     /     ЛАЗЕРНАЯ СЪЁМКА ЗЕМЛИ','N3 среди землянок и погребов','Планы 20 × 20 м. Низкая сторона каждой выемки обращена вниз.')
 for i,(k,name,tag) in enumerate([('N2021','Кунда · N3','Назначение неизвестно'),('K5','Скогбю · № 5','Военная землянка'),('Jarvekula-1','Ярвекюла · 1','Участок хранения картофеля'),('Sik-1','Сиконумми · 1','Участок хранения картофеля')]):
  x=47+568*(i%2);y=250+751*(i//2);w=534
  z.text(x,y,name,40,ink,'Bold',maxwidth=w)
  z.text(x,y+55,tag,29,teal,'Semibold',maxwidth=w)
  t=desc(g[k])
  draw(z.ax(x,y+104,w,w),k,g[k],t,t['az'])
  z.text(x,y+653,dec(t['cut_area'])+' м²    ·    глубина '+dec(t['depth'],2)+' м',32,ink,'Bold',maxwidth=w)
  z.text(x,y+699,'Гребень +'+str(int(round(100*t['med_m'])))+' см    ·    перепад '+str(int(round(t['contrast']*100)))+' см',28,muted,'Semibold',maxwidth=w)
 z.rule(1768)
 z.text(48,1790,'Синий показывает выемку, охра — возвышение. Тёмная линия проходит',30,ink,'Semibold',maxwidth=1104)
 z.text(48,1830,'на 20 см ниже местного уровня земли. Перепад измерен от типичной',30,ink,'Semibold',maxwidth=1104)
 z.text(48,1870,'высоты гребня до низкой стороны. Стрелка указывает на эту сторону.',30,ink,'Semibold',maxwidth=1104)
 z.text(48,1920,'Номера у Ярвекюла и Сиконумми даны для анализа. Назначение известно для участка.',25,muted,maxwidth=1104)
 z.text(48,1962,'Maa- ja Ruumiamet  ·  Maanmittauslaitos / CSC, CC BY 4.0  ·  EELIS  ·  Museovirasto',23,teal,'Bold',maxwidth=1104)
 z.save(out+'/Kunda-N3-comparison.png')
def longplan(dpi=100,out='.'):
 z=Figure(1200,1230,dpi)
 title(z,'ЛЯЭНЕ-ВИРУМАА    /    ОКОЛО 23 КМ МЕЖДУ ОБЪЕКТАМИ','Две формы в рельефе','Ульясте и Кунда. Одинаковый масштаб, север вверху, поле 26 × 26 м.')
 g=dict(np.load('local.npz'));ys,xs=np.mgrid[19:-19.1:-.25,-19:19.1:.25]
 rows=list(csv.DictReader(open('stretch.csv')))
 for i,(k,name,desc0) in enumerate([('N2021','Кунда · N3','Съёмка 2021 г.'),('U','Ульясте · Keldrimägi','Съёмка 2022 г.')]):
  x=47+i*568;w=534
  z.text(x,253,name,39,ink,'Bold',maxwidth=w);z.text(x,310,desc0,28,teal,'Semibold',maxwidth=w)
  r=next(t for t in rows if t['site']==k and t['frac']=='0.35')
  ax=z.ax(x,360,w,w)
  ax.imshow(g[k],extent=(-19.125,19.125,-19.125,19.125),origin='upper',cmap=cm,vmin=-1.52,vmax=.97,interpolation='bilinear')
  ax.contour(xs,ys,g[k],levels=[-float(r['low'])*.35],colors=[ink],linewidths=2,linestyles='solid')
  ax.set_xlim(-13,13);ax.set_ylim(-13,13);ax.set_aspect('equal');ax.set_axis_off()
  ax.plot([-11.8,-6.8],[11.7,11.7],color=ink,lw=3)
  ax.text(-9.3,9.8,'5 м',color=ink,fontproperties=fp('Bold'),fontsize=18,ha='center',va='bottom',path_effects=[pe.Stroke(linewidth=3,foreground=bg),pe.Normal()])
  z.text(x,911,dec(float(r['L']))+' × '+dec(float(r['W']))+' м',37,teal,'Bold')
  z.text(x,970,'Длина к ширине  '+dec(float(r['aspect']))+' к 1',28,ink,'Semibold',maxwidth=w)
 z.rule(1033)
 z.text(48,1051,'Чёрной линией выделена выемка на 35% локальной глубины после фильтрации.',26,ink,'Semibold',maxwidth=1104)
 z.text(48,1093,'В Ульясте контур захватывает и вероятный подход. Размер самого',26,ink,maxwidth=1104)
 z.text(48,1131,'помещения неизвестен. В реестре записан рассказ о погребе, вырытом военными.',26,ink,maxwidth=1104)
 z.text(48,1184,'Maa- ja Ruumiamet  ·  598640 и 582657 / 582656   ·   EELIS 702:KEL:001, 2009',24,teal,'Bold',maxwidth=1104)
 z.save(out+'/Kunda-N3-Uljaste.png')
if __name__=='__main__':phone();longplan()
