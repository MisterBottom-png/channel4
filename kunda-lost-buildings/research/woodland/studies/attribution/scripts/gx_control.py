"""Контроль 59N026E. Цель не входит в эту съёмку.
Основной расчёт по таблицам и архивным JSON. Для повторного выделения связок
с тех же сканов использовать --sift (дополнительная проверка, сохраняет в work).
"""
from oj import *
from shapely.geometry import Polygon
from shapely.ops import nearest_points
import re,sys
size=np.array([3791,3823])
series=list(range(57,62))
def file(j):return W/f'land/na{220877108+2*j}-0.jpg'
corners=np.array([[1431,1110],[2718,1102],[1434,3632],[2749,3621]])
def pix(e,n):
    x,y=toLL.transform(e,n)
    u=x-26;v=60-y
    return np.array([(1-u)*(1-v),u*(1-v),(1-u)*v,u*v])@corners
def en(q):return np.array(q)*[4,-4]+[643458,6593725]
marks={57:[[2261,2537],[2327,2488],[2378,2553],[2312,2601]],61:[[2190,2623],[2263,2660],[2226,2730],[2152,2696]]}
def approx(j,rot=0):
    u=(j-57)/4
    return (1-u)*np.roll(marks[57],rot,axis=0)+u*np.array(marks[61])
def rows(j,x):
    a,b=(np.asarray(x).reshape((-1,2))-size/2).T
    q=np.zeros((len(a),2,len(series)*4))
    q[:,:,4*(j-57):4*(j-56)]=np.stack([a,-b,np.ones_like(a),a*0,b,a,b*0,np.ones_like(a)],1).reshape(-1,2,4)
    return q
def data4(key):
    d=defaultdict(list)
    for r in dt('gx-control-'+key):
        d[int(r['кадр'])].append([float(x)for x in list(r.values())[1:]])
    return {j:np.array(a)for j,a in d.items()}
gcps=data4('anchors')
ties=data4('pairs')
def adjust(g=gcps,weights=20,t=ties):
    b=[];a=[]
    for j,p in g.items():
        a.extend(rows(j,p[:,:2]))
        b.extend(p[:,2:])
    for j,m in t.items():
        a.extend((rows(j,m[:,:2])-rows(j+1,m[:,2:]))*np.sqrt(weights/len(m)))
        b.extend(np.zeros((len(m),2)))
    return np.linalg.lstsq(np.vstack(a),np.ravel(b),rcond=None)[0]
def tr(j,xy,u):
    return rows(j,xy)@u
def rms(v):return np.sqrt(np.mean(np.asarray(v)**2))
def refit():
    # Допускается небольшое расхождение генератора ближайших соседей FLANN
    import cv2
    cv2.setNumThreads(2)
    def sift(j):
        a=cv2.imread(str(file(j)),0)
        assert tuple(a.shape)==(3823,3791)
        a=cv2.resize(a,(1896,1912),interpolation=cv2.INTER_AREA)
        mask=np.zeros(a.shape,np.uint8)
        mask[104:-104,94:-94]=255
        mask[:225,1450:]=0
        mask[:195,:193]=0
        k,d=cv2.SIFT_create(nfeatures=17000,contrastThreshold=.015).detectAndCompute(a,mask)
        return np.array([r.pt for r in k])*[3791/1896,3823/1912],d
    a,x=sift(57)
    q={}
    for j in series[:-1]:
        b,y=sift(j+1)
        mat=cv2.FlannBasedMatcher(dict(algorithm=1,trees=5),dict(checks=80)).knnMatch(x,y,k=2)
        pairs=np.array([[*a[m.queryIdx],*b[m.trainIdx]]for m,n in mat if m.distance<n.distance*.68])
        h,mask=cv2.estimateAffinePartial2D(pairs[:,:2].copy(),pairs[:,2:].copy(),method=cv2.RANSAC,ransacReprojThreshold=18)
        good=np.round(pairs[mask.ravel()==1],2)
        cells=good[:,:2]//300
        q[j]=np.stack([np.mean(t,axis=0)for cell in np.unique(cells,axis=0)if len(t:=good[np.all(cells==cell,axis=1)])>=4])
        a,x=b,y
    out(W/'gx-refit.csv',[[j,*r]for j,m in q.items()for r in m],'кадр x y след_x след_y',5)
    print('Сдвиг центров при повторной стыковке, м',np.round(np.linalg.norm((adjust(t=q)-adjust()).reshape(-1,4)[:,2:],axis=1)*4,2))
def records():
    hits={}
    nhits=[]
    for j in range(8):
        h=getj(W/'catalog'/f'nax{j}')['body']['hits']
        nhits.append({r['_source']['record']['naId']for r in h['hits']})
        for row in h['hits']:
            r=row['_source']['record']
            hits[r['naId']]=r
    assert nhits[7]==nhits[0] and not (nhits[5]&nhits[6])
    a=[]
    for k,r in hits.items():
        p=re.match(r'^(-?\d+\.\d+),\s*(-?\d+\.\d+)',r.get('scopeAndContentNote',''))
        lon,lat=float('nan'),float('nan')
        d,b=np.nan,''
        if p:
            lat,lon=map(float,p.groups())
            e=toEN.transform(lon,lat)
            d,b=min((np.linalg.norm(e-v),s)for s,v in xy.items())
        a.append([k,','.join(str(i)for i,u in enumerate(nhits)if k in u),r['title'],(r.get('productionDates')or [{}])[0].get('logicalDate',''),lat,lon,b,d,'https://catalog.archives.gov/id/'+str(k)])
    a.sort(key=lambda t:(np.isnan(t[-2]),t[-2],t[0]))
    out('gx-control-search.csv',a,'naId запрос серия дата_карточки широта долгота ближайшая расстояние_м ссылка',8)
    return {r[0]:r[4:6]for r in a}
# Границы фотополя на чёрной подложке. Без отсечения подписей и меток.
bounds={57:[130,118,3686,3654],58:[126,122,3694,3654],59:[130,118,3694,3642],60:[126,118,3706,3630],61:[106,122,3686,3654]}
def rect(z):
    x,y,X,Y=z
    return np.array([[x,y],[X,y],[X,Y],[x,Y]])
def geo(j,u):return en(tr(j,rect(bounds[j]),u))
def norm(x):return np.linalg.norm(x,axis=-1)
def control():
    rec=records()
    u=adjust()
    rows1=[];rows2=[]
    for j,m in gcps.items():
        drop=adjust({i:p for i,p in gcps.items()if i!=j})
        raw=m[:,:2]
        for n in range(len(m)):
            loo=adjust({**gcps,j:np.delete(m,n,0)})
            rows2.append([j,n+1,*[norm((tr(j,raw[n],v)[0]-m[n,2:])*4)for v in [u,loo,drop]]])
        a=geo(j,u)
        b=np.array([pix(*p) for p in a])
        center=a.mean(0)
        middle=approx(j).mean(0)
        p=pix(*center)
        mat=np.array([pix(*(center+q))-p for q in [[1,0],[0,1]]])
        estimated=np.linalg.solve(mat.T,p-middle)
        lat,lon=rec[220877108+2*j]
        ref=toEN.transform(lon,lat)
        variations=[geo(j,v).mean(0) for v in [drop,adjust(weights=0),adjust(weights=5),adjust(weights=80)]]
        d,k=min((Point(t).distance(Polygon(a)),k)for k,t in xy.items())
        rows1.append([j,'нарисован'if j in marks else 'между',*center,*p,*middle,*list(p-middle),norm(p-middle),norm(estimated),Polygon(b).hausdorff_distance(Polygon(approx(j))),norm(center-ref),norm(center-variations[0]),max(norm(center-q)for q in variations),k,d,Polygon(b).hausdorff_distance(Polygon(approx(j,-1)))])
    out('gx-control-fit.csv',rows2,'кадр опора ошибка_м без_опоры_м без_опор_кадра_м',2)
    out('gx-control.csv',rows1,'кадр контур E N факт_x факт_y схема_x схема_y dx_px dy_px сдвиг_px сдвиг_м размах_границ_px карточка_м без_опор_кадра_м наиб_смена_центра_м ближайшая расстояние_до_поля_м границы_малый_поворот_px',2)
    print('Ошибка опор, RMS и максимум, м',np.round([np.sqrt((np.array(rows2)[:,2:]**2).mean(0)),np.max(np.array(rows2)[:,2:],axis=0)],1))
    # Достаточное условие: расстояние до края больше максимума мысленного сдвига в любую сторону.
    mx=max(r[10]for r in rows1)
    guard=max(r[12]for r in rows1)
    test=[]
    g=defaultdict(list)
    for r in dt('gx-points'):g[r['серия'],r['номер']].append(r)
    for (s,k),a in g.items():
        for h in [mx,max(r[-1] for r in rows1),guard,50.]:
            x=np.array([float(r['запас_px'])for r in a])
            l=np.array([float(r['мин_вариант_px'])for r in a])
            v=np.array([float(r['макс_вариант_px'])for r in a])
            test.append([s,k,h,int(sum(x>h)),int(sum(l>h)),int(sum(v<-h))])
    out('gx-control-margin.csv',test,'серия кадр запас_px базовый_внутри все_варианты_внутри все_варианты_вне',2)
if __name__=='__main__':
    control()
    if '--sift' in sys.argv:refit()
