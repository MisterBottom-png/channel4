"""Фрагмент 9210 в исходном виде и с привязкой. Повторный срез исходных облаков в четырёх дополнительных местах."""
from running_map import *
from sections import *
from PIL import Image
import requests
import matplotlib.patheffects as pe
from matplotlib.patches import Circle
from scipy.spatial import cKDTree
def background():
    f=W/'catalog/eolg9210'
    if not f.exists():
        f.parent.mkdir(parents=True,exist_ok=True)
        r=requests.get('https://app.orienteerumine.ee/kaart/db/kaart/9210.gif',timeout=90)
        r.raise_for_status();f.write_bytes(r.content)
    assert digest(f)=='f2caa9f4dc338e0e8421af80e5363374c8c8034ae204cf4a9e5168ea7801ba96'
    return np.array(Image.open(f).convert('RGB'))
def main():
    pic=background()
    h=dict(versions(1992))['архив']
    pp=records(1992)[2]
    selected=[r for r in dt('sport-all')if r['contour']=='0.22']
    extras=[r for r in selected if not r['id']]
    assert len(extras)==4
    fig=plt.figure(figsize=(13.2,10.7));fig.text(.04,.949,'Какие ямы отметил картограф',color=ink,weight='bold',size=23)
    fig.text(.04,.913,'Kunda-Tigapõllu  ·  1∶15 000  ·  Полевая работа А. Леэсика в 1991 году  ·  Печатный лист 9210, 1992 год',color=ink,size=11.4)
    for i,desc in enumerate(('Фрагмент без разметки','Линии соединяют разные знаки с разными местами')):
        a=fig.add_axes((.035+i*.49,.475,.45,.391))
        a.set_title(desc,size=11.9,weight='bold',loc='left',color=ink,pad=8)
        a.imshow(pic,interpolation='nearest')
        a.set(xlim=(414,495),ylim=(734,665));a.set_axis_off()
        if i==0:continue
        for r in selected:
            k=r['id']; j=int(r['mark'])
            u,v=pp[j]
            pos=allpoints[k]if k else np.array([r['e'],r['n']],float)
            x,y=pr(h,es([pos]))[0]
            rr=15*np.linalg.norm(h[:2,0])
            color=blue if k in N else teal if k in L else red if not k else '#695580'
            a.add_patch(Circle((u,v),rr,ls=':',linewidth=.6,ec=ink,fc='none',alpha=.6))
            a.plot([x,u],[y,v],lw=1,alpha=.84,color=color)
            a.scatter(x,y,s=45 if k in names else 35,edgecolor='white',linewidth=.85,facecolor=color,marker='o' if k else 'D',zorder=3)
            off={0:(0,6),4:(-8,6),5:(1,6),6:(3,6),8:(-4,6),9:(1,6),10:(1,7),11:(-2,7),12:(3,-12),14:(-4,-12),15:(-9,7),16:(0,-12),13:(0,7),17:(10,-10),19:(0,-12),20:(-4,-12),21:(-9,-13),22:(6,6),23:(0,6),24:(4,6)}
            label=k or '№'+str(j)
            a.annotate(label,(x,y),xytext=off.get(j,(0,6)),textcoords='offset points',ha='center',color=color,size=8.3,weight='bold',path_effects=[pe.withStroke(linewidth=2.2,foreground='white')])
        x,y=pr(h,es([xy['L8']]))[0]
        a.scatter(x,y,s=60,linewidth=1.5,color=teal,marker='x',zorder=4)
        a.annotate('L8',(x,y),xytext=(0,7),textcoords='offset points',ha='center',color=teal,size=8.3,weight='bold',path_effects=[pe.withStroke(linewidth=2,foreground='white')])
    fig.text(.04,.447,'Пунктир — 15 м вокруг каждого из 26 знаков в выбранном окне. N1 дальше. У L8 нет отдельной пары. Цветные точки — центры по лазеру.',color=ink,size=10)
    fig.text(.04,.413,'Четыре совпадения за пределами прежнего списка 75 объектов',color=ink,weight='bold',size=14)
    rows=[]; hist={}
    for y in [2019,2021]:
        cloud0=points(cloud('598640',str(y)+'_madal'),(2,));tr=cKDTree(cloud0[:,:2])
        for i,r in enumerate(extras):
            k=r['mark'];center=np.array([r['e'],r['n']],float)
            a=localize(cloud0,tr,center)
            z,dist=grid(a)
            for pair in [(9,15),(8,12),(11,17)]:
                b=plane(a,*pair)[0];g=ndi.gaussian_filter(field(z,b),1.5)
                m=stats(a,g,b,dist,k,y,pair[0],.15,0)
                rows.append(m)
                if pair!=(9,15):continue
                hist[k,y]=g
        del tr,cloud0
    out('sport-four.csv',rows)
    for i,r in enumerate(extras):
        k=r['mark']
        a=fig.add_axes((.04+i*.238,.116,.205,.226))
        a.set_title('№'+k+'    ·    '+str(round(float(r['distance']),1)).replace('.',',')+' м от знака',size=10,weight='bold',loc='left',color=red)
        g=hist[k,2021]
        a.imshow(g,extent=(-14.55,14.55,-14.55,14.55),origin='lower',cmap=cm,vmin=-1.05,vmax=.42)
        for y,c,s in [(2019,'white','-'),(2021,ink,'--')]:
            a.contour(X,Y,hist[k,y],[-.2],colors=[c],linestyles=[s],linewidths=[1.05])
        a.set(xlim=(-8,8),ylim=(-8,8))
        a.plot([-7,-2],[-7,-7],color=ink,lw=2)
        a.text(-4.5,-6.2,'5 м',color=ink,size=8,ha='center')
        a.set_axis_off()
    fig.text(.04,.072,'Контур на 20 см ниже местного грунта. Белая линия — 2019, тёмный штрих — 2021. Север вверху. Номера относятся к строкам списка знаков.',color=ink,size=9.6)
    fig.text(.04,.033,'Источники   Eesti Orienteerumisliit / Rakvere OK, фрагмент карты 9210  ·  Maa- ja Ruumiamet, LAZ 598640  ·  Условные знаки не раскрывают назначение.',color='#495d67',size=9.1)
    fig.savefig(F/'map9210.png',dpi=180);plt.close(fig)
if __name__=='__main__':main()
