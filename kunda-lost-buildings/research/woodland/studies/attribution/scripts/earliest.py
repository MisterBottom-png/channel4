"""Порог уверенного обнаружения для облаков точек и разбор двух исключений."""
from sections import *
def combined():
    accepted={(r['id'],r['series']):r for r in dt('episodes')}
    raw={(r['id'],r['series']):r for r in dt('returns')}
    earlier=dates[:8]
    rows=[]
    for k in names:
        good=[];possible=[];comment=[]
        for j in earlier[:-1]:
            a=accepted[k,j]
            b=raw.get((k,j),{})
            if int(a['pass1']):
                good.append(j); comment.append('модель грунта')
            elif b.get('pass30')=='1' and int(b['of_2_8'])>=2:
                good.append(j);comment.append('последние отражения и ≥2 точки грунта')
            elif (a['hint']=='1' or b.get('pass40')=='1' or int(b.get('agree',0))>=2 or (int(b.get('agree',0))>=1 and int(b.get('of_2_8',0))>=1)):
                possible.append(j)
        good+=['2019_madal','2021_madal']
        if k=='C':possible.insert(0,'2009_tava')  # см. data/dated.csv, низкие точки на западе
        rows.append(dict(id=k,also_possible=next((x for x in possible if dates.index(x)<dates.index(good[0])),''),first=good[0],
                         method=comment[0]if comment else 'плотная съёмка',again=good[1],absence='не установлена'))
    out('laz-dates.csv',rows)
def figure():
    fig=plt.figure(figsize=(12,7.3))
    fig.text(.055,.923,'Две ловушки при датировке по лазерным точкам',fontsize=20,weight='bold',color=ink)
    fig.text(.055,.874,'Высота указана относительно окружающей земли каждого года. Ни одна из этих съёмок не датирует рытьё.',fontsize=11,color=ink)
    fig.text(.055,.79,'N3   Четыре точки из класса «шум»',color=blue,weight='bold',size=13)
    fig.text(.53,.79,'A   Пять мест в двух съёмках',color=teal,weight='bold',size=13)
    ax=fig.add_axes((.11,.302,.325,.425))
    g=getgrid('N3',2021)['g']
    ax.imshow(g,extent=(-14.55,14.55,-14.55,14.55),origin='lower',cmap=cm,vmin=-2,vmax=.8)
    ax.contour(X,Y,g,[-1.,-.20],colors=['#e7ebd8','white'],linestyles=[':','solid'],linewidths=[.95,1.1])
    pp=[r for r in dt('return-xyz')if r['id']=='N3'and r['series']=='2009_tava']
    for i,r in enumerate(pp):
        x,y,h=[float(r[v])for v in ['east','north','dz']]
        ax.scatter(x,y,s=54,edgecolor=ink,facecolor='#ffcb59',linewidth=.9,zorder=3)
        lab=[(-40,-20),(-52,17),(12,-23),(7,22)][i]
        ax.annotate(('%.2f'%h).replace('.',','),(x,y),xytext=lab,textcoords='offset points',arrowprops=dict(arrowstyle='-',color=ink),fontsize=8.5,color=ink,bbox=dict(facecolor='white',pad=2,linewidth=0))
    ax.set(xlim=(-6.5,6.5),ylim=(-6.5,6.5),xlabel='На восток от центра, м',ylabel='На север, м')
    ax.tick_params(labelsize=8);ax.spines[:].set_visible(False)
    fig.text(.055,.157,'Рельеф 2021 г.  •  Золотые точки и подписи — 2009 г.\nНаихудшее расхождение с двумя поздними моделями\nбыло меньше 7,1 см. Все четыре точки из одной полосы.',size=10,linespacing=1.5,color=ink,va='top')
    a=fig.add_axes((.562,.302,.375,.425))
    series=dt('all-A')
    for j in range(1,6):
        x,y=[float(series[v]['min1_site'+str(j)])for v in (3,4)]
        a.plot([j-.12,j+.12],[x,y],linestyle='-',lw=2,color='#afc4bb')
        a.scatter(j-.12,x,color=red,s=59,label='2013' if j==1 else None,zorder=3)
        a.scatter(j+.12,y,color=teal,s=59,label='2014' if j==1 else None,zorder=3)
    a.set_xticks(range(1,6));a.set(xlim=(.5,5.5),ylim=(-1.61,.12),xlabel='Место исходного измерения',ylabel='Самое низкое отражение в радиусе 1 м, м')
    a.spines[:].set_visible(False);a.grid(axis='y',color='#d9dfdb');a.tick_params(labelsize=8)
    a.axhline(0,color=ink,lw=.8);a.legend(ncol=2,loc='upper center',frameon=False,fontsize=9)
    fig.text(.53,.157,'Включены все классы отражений. Окна соседних точек\nпересекаются. Нижняя видимая поверхность поднялась.\nПод ней могли остаться ветви, наносы или пустоты.',size=10,linespacing=1.5,color=ink,va='top')
    fig.text(.055,.035,'Maa- ja Ruumiamet   /   LAZ 598640 и 597640     •     Оякюла     /     Ляэне-Вирумаа',size=8.5,color='#596e77')
    fig.savefig(F/'earliest.png',dpi=166);plt.close(fig)
if __name__=='__main__':
    combined()
    figure()
