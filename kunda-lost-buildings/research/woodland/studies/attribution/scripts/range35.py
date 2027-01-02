"""Проверка наземного ограничения 16.10.1935 по трём разным толкованиям Тигапыллу.
Цифровые копии и координаты в tables/land-inputs.csv и wood.py. x,y в пикселях от СЗ.
"""
from wood import *
import matplotlib.pyplot as plt
from matplotlib.patheffects import withStroke
def ew(x,y):return np.array([637000+x*2,6604100-y*2.])
def farm():
    # ERA.T-3.22.5218, лист 1. В рукописи X север, Y восток. X5: 108,65.
    d=np.array([[0,0],[56.49,91.28],[157.14,-1.69],[128.63,-34.28],[108.65,-16.19],[74.20,-48.31]])
    ids={r['properties']['tunnus'].split(':')[-1]:shape(r['geometry'])for r in getj(W/'catalog/kyfarm')['features']}
    # Ход 1 → 2 по границе Pühalepiku № 2, нынешний Piiri. Vahtramäe касается вершины 1. Точки выбираем по стыку земель и направлению стороны.
    a=ids['0253'];b=ids['0072']
    c=np.array(a.intersection(ids['0580']).coords)
    anchor,end=sorted(c,key=lambda q:q[0])[0],sorted(c,key=lambda q:q[0])[-1]
    assert np.allclose(anchor,np.array(a.intersection(b).coords)[0],atol=.001,rtol=0) and np.linalg.norm(anchor-end)>100
    near=np.array(a.exterior.coords);v=anchor+d[:,::-1]
    print('Площадь, точка 1, ход 1–2, точка 6 до вершины',Polygon(v).area,anchor,az(*(end-anchor)),np.linalg.norm(near-v[-1],axis=1).min())
    print('Доля в Aasametsa',Polygon(v).intersection(a).area/Polygon(v).area)
    out('farm37.csv',[[i+1,*q,*z]for i,(q,z)in enumerate(zip(d,v))],'point X_north_m Y_east_m E_m N_m')
    return v,ids
homes={r['properties']['kood'][:3]:np.array(r['geometry']['coordinates'])for r in getj(B/'sources/forest.geojson')['features']if r['properties']['nimi']=='Tigapõllu metsavahikoht'}
w=ew(1014,2659);l=ew(1224,2674);t=ew(2123,2876)
def off(p,t0,l0=l):
    v=t0-l0
    return np.dot(p-l0,np.array([-v[1],v[0]]))/np.linalg.norm(v)
def overlay(v):
    poly=Polygon(v);ctr=np.array(poly.centroid.coords[0])
    rows=[]
    for k in names:
        p=xy[k];z=[off(p,x,l+d)for x in v for d in [[0,0],[30,30],[-30,-30],[30,-30],[-30,30]]]
        rows.append([k,*p,off(p,t),off(p,ctr),min(z),max(z),off(p,homes['903']),poly.distance(Point(p)),*[np.linalg.norm(p-homes[m])for m in ['903','902']]])
    out('range35.csv',rows,'id E_m N_m by_symbol_m by_centre_m by_vertices_min_m by_vertices_max_m by_903_m to_farm_edge_m to_903_m to_902_m')
    for sl in [slice(0,18),slice(18,24),slice(24,25)]:
        a=np.array([r[3:]for r in rows[sl]])
        print([list(map(int,np.rint(r)))for r in [a.min(0),a.max(0)]])
    print('Центр',ctr,'знак',t,'до 903',np.linalg.norm(ctr-homes['903']),poly.distance(Point(homes['903'])))
    return ctr
def chart(v,ids,ctr):
    ink='#173740';red='#b22e14';blue='#154697';paper='#f7f5ef'
    fig=plt.figure(figsize=(14,7.8),facecolor=paper)
    fig.text(.04,.925,'Где проходила южная граница стрельб',weight='bold',fontsize=24,color=ink)
    fig.text(.04,.864,'16 октября 1935 года   /   Проверка названий хуторов из газетного предупреждения',fontsize=15,color=ink)
    im=Image.open(dir0/'ew_25T35.png')
    def image(a,x,y,w0,h):
        a.imshow(im.crop((x,y,x+w0,y+h)),extent=(*[ew(i,y)[0]-640000 for i in [x,x+w0]],*[ew(x,i)[1]-6598000 for i in [y+h,y]]))
        a.tick_params(labelsize=8,colors=ink)
        for sp in a.spines.values():sp.set_visible(False)
    def ix(p):return (np.array(p)-[640000,6598000]).T
    def label(a,p,s,c=ink,dx=0,dy=0):
        a.text(*(ix(p)+[dx,dy]),s,va='center',ha='center',fontsize=10,color=c,fontweight='bold',path_effects=[withStroke(linewidth=3,foreground=paper)])
    a=fig.add_axes([.048,.216,.624,.595]);image(a,871,2550,1323,685)
    for r in v:
        a.plot(*ix([l,r]),c=red,alpha=.27,lw=.8)
    a.plot(*ix([w,l,t]),c=red,lw=2.2);a.plot(*ix([l,homes['903']]),'--',c=blue,lw=2)
    a.scatter(*ix([w,l,t]),c=red,s=39,zorder=6)
    a.scatter(*ix([homes['903']]),c=blue,marker='D',s=39,zorder=6)
    a.fill(*ix(v),fc=red,alpha=.3)
    for ks,c in [(N,'#02344a'),(L,'#972269'),(S+['G'],'#02694f')]:
        a.scatter(*ix([xy[k]for k in ks]),s=24,c=c,edgecolor='white',linewidth=.65,zorder=5)
    for p,s,c,dx,dy in [(w,'Villemi',red,0,85),(l,'Laiamäe',red,20,77),(t,'Tigapõllu',red,-40,95),(homes['903'],'903',blue,80,-25),(xy['N7'],'N и L',ink,-303,-40),(xy['A'],'A–F',ink,-213,-19),(xy['G'],'G',ink,-70,0)]:
        label(a,p,s,c,dx,dy)
    a.plot([-1110,-610],[-206,-206],color=ink,lw=3)
    label(a,[639140,6597880],'500 м')
    b=fig.add_axes([.71,.19,.264,.645]);image(b,1994,2791,234,303)
    for z,col in [('0253',ink),('0417',blue),('0072','#006e55')]:
        g=ids[z]
        b.plot(*ix(list(g.exterior.coords)),c=col,lw=1.5)
    b.set_xlim(988,1456);b.set_ylim(-88,518)
    b.fill(*ix(v),fc=red,ec=red,alpha=.32);b.plot(*ix(v[[0,1,2,3,4,5,0]]),c=red,lw=2)
    b.scatter(*ix([homes['903']]),c=blue,marker='D',s=47,zorder=5)
    for p,s,c,dx,dy in [(ctr,'№ 66',red,0,2),(homes['903'],'903',blue,-10,-23),(v[0],'1',red,0,-13),(v[-1],'6',red,-12,4),(v[1],'2',red,13,3),(v[2],'3',red,-2,15),(v[2],'Aasametsa',ink,52,43),(v[1],'Piiri',ink,52,-54),(v[0],'Vahtramäe','#006e55',-45,-58)]:
        label(b,p,s,c,dx,dy)
    fig.text(.048,.146,'Красная линия соединяет условные знаки. Синий пунктир показывает замену хутора точкой лесной охраны.',fontsize=12,color=ink)
    fig.text(.048,.095,'Справа — восстановленный надел № 66 и современные межи. Привязка по углу 1. Север вверху.',fontsize=12,color=ink)
    fig.text(.048,.047,'L-EST97, метры от 640000 / 6598000   ·   Maa- ja Ruumiamet, EW 1 : 25 000   ·   Rahvusarhiiv, ERA.T-3.22.5218   ·   Pärandkultuur',fontsize=10,color=ink)
    fig.savefig(F/'range35.jpg',dpi=166);plt.close(fig)
if __name__=='__main__':
    v,ids=farm();ctr=overlay(v);chart(v,ids,ctr)
