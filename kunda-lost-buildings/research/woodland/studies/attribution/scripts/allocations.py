"""Проверка местоположения отводов 1945 и 1955. Показаны два прочтения первого.
Координаты контрольных точек оцифрованы в окнах size (левая верхняя граница, ширина, высота, ширина экрана).
"""
from wood import *
import matplotlib.pyplot as plt
from matplotlib.patheffects import withStroke
from scipy.ndimage import map_coordinates
from matplotlib.patches import Circle
from pyproj import Transformer
from ewsheet import sheet
ink='#163b3e';paper='#f7f6f1';teal='#005f5a';hot='#bd370d';blue='#1849ad';warm='#ffc054'
u=Transformer.from_crs(28405,3301,always_xy=True)
sets={
 1945:('kn45',(342,984,1450,852,725),(493,412,1080,620,756),
 [[157,57,177,97],[429,221,349,223],[269,325,267,241],[543,307,419,253],[386,207,323,214]],
 {'флот':[[157,57],[429,221],[359,379],[84,215]]}),
 1955:('kn55',(900,877,2010,1100,931),(2140,1701,1140,751,798),
 [[76,386,81,355],[305,353,276,320],[618,265,540,230],[836,77,718,62],[279,171,242,166],[415,422,369,372],[221,147,204,147],[379,297,344,261]],
 {'у Линнузе':[[168,386],[182,380],[190,398],[176,404]],
  'западнее развилки':[[686,80],[698,64],[724,102],[706,111]],
  'у развилки':[[789,32],[798,27],[860,100],[850,107]]})
}
def tofull(crop,p):
    x,y,w,h,view=crop
    return np.array(p)*w/view+[x,y]
def base(crop,p):return tofull(crop,p)*[10/3,-10/3]+[635000,6604000]
def minr(p):
    z=Polygon(p)
    return min((z.distance(Point(xy[k])),k)for k in names)
def proj(p):
    return np.array(u.transform(*np.array(p).T)).T
def fitgroup(t):
    k,c,a,r,plots=sets[t]
    z=np.array(r)
    pts=tofull(c,z[:,:2]);ground=rel(base(a,z[:,2:]))
    m=fit(np.c_[pts,ground])
    return pts,ground,m
def run():
    points=[];rows=[]
    for t,(k,c,a,r,plots)in sets.items():
        pts,ground,m=fitgroup(t)
        err=apply(pts,m)-ground
        test=[np.linalg.norm(apply(p,fit(np.delete(np.c_[pts,ground],i,0)))-g) for i,(p,g)in enumerate(zip(pts,ground))]
        print(t,'RMS',np.sqrt(np.mean(np.sum(err**2,1))),'контроль',max(test))
        for i,(p,g,e,v)in enumerate(zip(pts,ground,err,test)):
            points.append([t,i+1,*p,*abs0(g),*e,np.linalg.norm(e),v])
        for nm,verts in plots.items():
            reg=abs0(apply(tofull(c,verts),m))
            print(nm,minr(reg))
            for j,p in enumerate(reg):rows.append([t,nm,j+1,*p,*minr(reg)])
    sk=proj([[5467830,6601675],[5468560,6601080],[5468360,6600590],[5467500,6601300]])
    print('условная СК-42',minr(sk))
    print('СК-42 относительно привязки',sk-np.array([r[3:5]for r in rows[:4]]))
    for j,p in enumerate(sk):rows.append([1945,'условная СК-42',j+1,*p,*minr(sk)])
    print('долгота',max(toLL.transform(*xy[k])[0]for k in names))
    out('allot-ties.csv',points,'year point x_px y_px E_m N_m dE_m dSouth_m error_m held_out_m')
    out('allot-sites.csv',rows,'year label vertex E_m N_m min_m nearest_ID')
    checks=[]
    for k,e,n in [('Летипеа',646200,6603700),('Тоолсе',638400,6601000)]+[(s,*xy[s])for s in ('N3','L2','A','G')]:
        checks.append([k,int(e),int(n),*sheet(int(e),int(n),'nltopo_vanem')])
    out('allot-sheets.csv',checks,'id E_m N_m sheet year url')
def plate():
    f=plt.figure(figsize=(14,9.7),facecolor=paper)
    f.text(.04,.933,'Какой участок назывался «Кунда»',size=23,weight='bold',color=ink)
    f.text(.04,.892,'Фрагменты слева и в центре показаны в исходной ориентации. Справа те же границы на топокарте 1948 года.',color=teal,size=12)
    b=Image.open(dir0/'kn-area-nltopo_vanem_25T.png').convert('RGB')
    for j,t in enumerate((1945,1955)):
        k,c,a,r,plots=sets[t];pts,ground,m=fitgroup(t)
        im=Image.open(dir0/(k+'-med.jpg')).convert('RGB')
        x,y,w,h,_=c
        # В третьем столбце тот же охват и шаг, что на исходном плане
        Y,X=np.mgrid[0:h:w/1200,0:w:w/1200]
        pix=np.stack([X.ravel()+x,Y.ravel()+y],1)
        en=abs0(apply(pix,m))
        jx=(en-[635000,6604000])*[.3,-.3]-.5
        z=np.dstack([map_coordinates(np.asarray(b)[:,:,i],jx[:,::-1].T,order=1).reshape(X.shape)for i in range(3)])
        for v in range(3):
            ax=f.add_axes([.036+v*.317,.505-.329*j,.297,.305])
            ax.axis('off')
            ax.set_title([f'{t}   /   фрагмент', 'Контур и опоры','Наложение   /   1948'][v],loc='left',size=13,color=ink,weight='bold')
            ax.imshow(im.crop((x,y,x+w,y+h))if v!=2 else z,extent=(x,x+w,y+h,y))
            if v:
                for p in (pts if v==1 else apply(ground,inv(m))):
                    ax.scatter(*p,s=22,facecolors='none',edgecolors=blue,linewidth=1.3)
                for verts in plots.values():
                    ax.plot(*tofull(c,verts+[verts[0]]).T,c=hot,lw=2)
                lx=200/np.linalg.norm(m[0,:2])
                ax.plot([x+w*.06,x+w*.06+lx],[y+.91*h]*2,c=ink,lw=3)
                ax.text(x+w*.06,y+.86*h,'200 м',size=10,weight='bold',color=ink,path_effects=[withStroke(foreground='white',linewidth=3)])
            ax.set_xlim(x,x+w);ax.set_ylim(y+h,y)
    f.text(.04,.13,'Синие кружки — опоры. Красные линии повторяют границы на планах. Каждая группа ям лежит за пределами этих отводов.',color=ink,size=11.5)
    f.text(.04,.084,'1945    ERA.R-1.16.10, л. 4   ·   Рохна и Тоолсе     /     1955    ERA.R-1.16.132, л. 52   ·   у реки Кунда и восточнее',size=11,color=ink)
    f.text(.04,.048,'Rahvusarhiiv     /     Maa- ja Ruumiamet, nltopo_vanem_25T     /     Размеры участков сопоставимы внутри каждой строки.',size=10,color=teal)
    f.savefig(F/'allotments.jpg',dpi=166);plt.close(f)
if __name__=='__main__':run();plate()
