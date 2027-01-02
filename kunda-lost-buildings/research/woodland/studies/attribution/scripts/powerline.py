"""Где проходит условный знак ЛЭП относительно G, светлого пятна и дороги?
x,y в м на восток и юг от E640360 N6598026, L-EST97. Не трассировка кабеля.
Сначала сравнение без поправок WMS, затем локально с проверками по очереди.
"""
from woodplate import *
from PIL import ImageOps
from shapely import points as sh_points,distance as sh_distance
from shapely.geometry import Point
from shapely.ops import nearest_points
org=np.array([360.,774.])
G=g-org
def local(p):return rel(p)-org
def gh(k):return dir0/('gh'+k)
def structures(k):
    return {f['properties']['etak_id']:shape(f['geometry']) for f in json.loads(gh('e_'+k+'.geojson').read_text())['features']}
trafo=structures('602_tehnopaigaldis_p')[4205500]
lt=structures('601_elektriliin_j')[4502014]
build=structures('401_hoone_ka')
assert '1970' in (W/'catalog/ghinfonltopo_c63_10T').read_text()
sources={61:'nltopo_uuem_25T',70:'nltopo_c63_10T'}
# Дорога в рамке и точки смены направления знака. Не измеряем положение отдельных опор.
wires={61:np.array([[148,417],[556,371.5],[756,380],[742,196]]),
       70:np.array([[161,415],[371,422],[462,432],[590,452],[803,414]])}
route={61:[[447,472],[539,406],[621,342]],70:[[428,465],[621,365]]}
# Названия ориентиров не означают, что сохранился сам материал постройки.
# Независимые от положения знака ЛЭП. Риск преемственности привязки снимков см. в тексте.
features=['длинная постройка на западном берегу','переход Тоолсе','постройка Тийги',
    'северная развилка на большой дороге','пересечение на опушке','малый ручей']
marks={
61:[[120,410],[297,457],[367,299],[716,87],[621,342],[411,486]],
70:[[109,424],[304,434],[380,335],[709,90],[628,332],[430,461]],
141951:[[111,414],[299,435],[375,282],[726,101],[619,333],[422,467]],
40245:[[111,428],[303,432],[375,282],[725,100],[619,333],[427,464]],
227887:[[103,429],[302,434],[375,282],[724,101],[619,333],[425,465]]}
# Положение центра G и пятна в общей системе этих снимков из photo_mark.
def variants(p,q):
    a=np.column_stack([marks[p],marks[q]])
    yield 'WMS',np.eye(3)
    yield 'все',fit(a)
    for j in range(len(a)):yield f'без_{j+1}',fit(np.delete(a,j,axis=0))
    yield 'сдвиг',np.vstack((np.eye(3)[:2],[*np.median(a[:,2:]-a[:,:2],axis=0),1]))
def result(p,q,u,m):
    r=apply(marks[p],m);d=np.linalg.norm(r-marks[q],axis=1)
    w=apply(wires[p],m);l=LineString(w);h=Point(G)
    a=np.array(nearest_points(l,h)[0].coords[0])
    i=np.argmin([LineString([x,y]).distance(h)for x,y in zip(w,w[1:])])
    angle=az(*(w[i+1]-w[i])*[1,-1])
    y0=np.interp(G[0],w[:3 if p==61 else 5,0],w[:3 if p==61 else 5,1])
    d1=LineString(apply(route[p],m)).distance(h)
    z=np.linalg.norm(w[1 if p==61 else 3]-local(trafo.coords[0]))
    x0=l.intersection(LineString(apply(route[p],m)))
    return [p,q,u,np.mean(d**2)**.5,d.max(),*a,y0-G[1],l.distance(h),angle,z,d1,*x0.coords[0],x0.distance(h)],r,d,l
def calc():
    rows=[];tie=[];cs=[]
    masks={}
    for k in (141950,141951):
        for v in (.35,.50,.65):
            x,y,b=mask(k,2,v);masks[k,v]=sh_points(G+np.c_[x[b],y[b]])
    for p in (61,70):
        for q in (141951,227887,40245):
            for u,m in variants(p,q):
                r,z,d,w=result(p,q,u,m);rows.append(r)
                for j,a in enumerate(features):tie.append([p,q,u,j+1,a,*marks[p][j],*marks[q][j],*z[j],d[j]])
                for (k,v),b in masks.items():
                    a=sh_distance(w,b);cs.append([p,q,u,k,v,a.min(),np.median(a),a.max(),np.mean(a<1)])
    out('power-lines.csv',rows,'sheet photo variant rms_m max_m xnear ynear S_at_G_m distance_m az_deg bend_trafo_m path_m xcross ycross cross_G_m')
    out('power-fit.csv',tie,'sheet photo variant i point x1 y1 x2 y2 xfit yfit error_m')
    out('power-spot.csv',cs,'sheet photo variant frame ratio min_m med_m max_m fraction_under1m')
    parts=[['ETAK',4205500,trafo.distance(Point(xy['G'])),*local(trafo.coords[0])],
        ['ETAK',4502014,lt.distance(Point(xy['G'])),*local(nearest_points(lt,Point(xy['G']))[0].coords[0])]]
    for k in [300711,466132,4307015,468501]:
        a=build[k].centroid;parts.append(['центр здания',k,a.distance(Point(xy['G'])),*local(a.coords[0])])
    for q in [141951,227887,40245,61,70]:
        a=np.array(marks[q])
        chain=a[[0,1,5]];x,y=G
        # До точки напротив G по ручью и диагонали к востоку, затем от дороги к выемке.
        pt=G+[12,23]
        path=LineString([*chain,pt,G])
        parts.extend([['напрямую от западного двора',q,np.linalg.norm(a[0]-G),*a[0]],
                      ['ломаная от западного двора',q,path.length,*a[0]],
                      ['напрямую от Тийги',q,np.linalg.norm(a[2]-G),*a[2]]])
    out('power-anchors.csv',parts,'source id m x y')
    for p in (61,70):
        for u in ['WMS','все','без']:
            a=np.array([s[3:]for s in rows if s[0]==p and s[2].startswith(u)])
            print(p,u,np.round(np.array([a.min(axis=0),a.max(axis=0)])[:,[0,1,4,5,6,7,11]],1))
def crop(k,l=0,t0=0,w=850,h=520,res=1.):
    if k in sources or isinstance(k,str):
        a=Image.open(gh((sources.get(k,k))+'.png')).convert('RGB');ex,ny,s=185,164,.5
    else:
        a=Image.open(W/'photos'/('m'+str(k)+'.png')).convert('L');ex,ny,s=225,594,.6
    yy,xx=np.mgrid[t0:t0+h:res,l:l+w:res]
    def u(z):return ndi.map_coordinates(z,[(yy+ny)/s,(xx+ex)/s],order=1,cval=0.)
    z=np.asarray(a)
    if z.ndim==2:return ImageOps.autocontrast(Image.fromarray(u(z)),cutoff=.15)
    return Image.fromarray(np.dstack([u(z[:,:,j])for j in range(3)]))
if __name__=='__main__':calc()
