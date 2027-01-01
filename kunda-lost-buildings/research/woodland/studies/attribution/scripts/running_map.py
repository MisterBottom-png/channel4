"""Карта 9210 и производное издание. Опоры независимы от ям. Назначение разных знаков разным выемкам."""
from oj import *
from scipy.optimize import linear_sum_assignment
from scipy.spatial.distance import cdist
from shapely.geometry import LineString
yy=(1992,2003)
src={1992:'9210',2003:'2003017'}
def fit(ground,pix):
    x,y=ground.T;u,v=pix.T;t=np.ones_like(x)
    a,b,c,d=np.linalg.lstsq(np.vstack((np.c_[x,-y,t,t*0],np.c_[y,x,t*0,t])),np.r_[u,v],rcond=None)[0]
    return np.array([[a,-b,c],[b,a,d],[0,0,1.]])
def pr(H,q):
    return np.c_[q,np.ones(len(q))]@H[:2].T
def es(q):
    return (np.asarray(q)-[640000,6598800])*[1,-1]
def en(q):
    return np.asarray(q)*[1,-1]+[640000,6598800]
def network():
    return {f['properties']['etak_id']:es(f['geometry']['coordinates'])for f in getj(I/'data/paths.geojson')['features']}
def records(yr):
    q=[r for r in read(I/'data/orcontrols.csv') if int(r['map_year'])==yr]
    def get(field1,field2):return np.array([[float(r[field1]),float(r[field2])]for r in q])
    world=es(get('est_easting','est_northing')); ctl=get('image_px_e','image_px_s')
    q=[r for r in read(I/'data/symbols.csv')if int(r['map_year'])==yr]
    pixels=get('image_px_e','image_px_s')
    geom=network()
    alt=np.array([geom[x][-1]for x in (5063420,5063427,5063426,5071933)])
    # Независимая проверка по полосе дороги на севере, по второстепенному примыканию снизу.
    extra=np.array([[477.6,740.2],[394.8,665],[470,650]] if yr==1992 else [[711.,1196.],[609.6,1117.],[703.,1073.]])
    return world,ctl,pixels,alt,extra
def versions(yr):
    world,ctl,pixels,alt,extra=records(yr)
    yield 'архив',fit(world[:4],ctl[:4])
    yield 'ETAK',fit(alt,ctl[:4])
    for j in range(4):
        sel=np.arange(4)!=j
        yield 'без '+str(j+1),fit(world[:4][sel],ctl[:4][sel])
def match(pos,marks,t):
    # Максимум пар в допуске, затем минимум общей длины. Каждая сторона встречается не более раза.
    d=cdist(pos,marks)
    i,j=linear_sum_assignment(np.where(d<=t,d,1e6))
    return {a:(int(b),d[a,b])for a,b in zip(i,j) if d[a,b]<=t}
def criterion(yr):
    world,ctl,pixels,alt,extra=records(yr)
    m=np.linalg.inv(dict(versions(yr))['архив'])
    marks=pr(m,pixels)
    net=network()
    checks=[]
    base=pr(m,ctl[:4])
    loo=[]
    for j in range(4):
        H=np.linalg.inv(dict(versions(yr))['без '+str(j+1)])
        loo.append(float(np.linalg.norm(pr(H,ctl[[j]])[0]-world[j])))
    checks.append([yr,'м/пиксель',np.linalg.norm(m[:2,0])])
    for i,r in enumerate(loo,1):checks.append([yr,'исключённая опора '+str(i),r])
    for i,q in enumerate(world[4:],4):checks.append([yr,'дальняя проверка '+str(i+1),np.linalg.norm(pr(m,ctl[[i]])[0]-q)])
    for i,q in enumerate(pr(m,extra)):
        v=(np.linalg.norm(q-net[5063420][0]) if i==0 else LineString(net[5063430 if i==1 else 5063426]).distance(Point(q)))
        checks.append([yr,['южная развилка','западная дорога поперёк','восточная дорога поперёк'][i],v])
    return checks
def run():
    target=list(allpoints)
    pts=es([allpoints[k]for k in target])
    txy=es([xy[k]for k in N+L])
    rows=[];others=[];diags=[];cnt=[];ctrl=[];variants=[];plots=[]
    for yr in yy:
        world,ctl,pixels,alt,extra=records(yr)
        ctrl.extend(criterion(yr))
        for kind,h in versions(yr):
            z=pr(np.linalg.inv(h),pixels)
            dist=cdist(pts,z)
            for margin in [10,15,20,25]:
                selected=match(pts,z,margin)
                mp=match(txy,z,margin)
                for gg,ids0 in [('N',N),('L',L),('оба',N+L)]:
                    a=[target.index(k)for k in ids0]
                    variants.append([yr,kind,margin,gg,len(match(pts[a],z,margin)),sum((N+L).index(k)in mp for k in ids0),sum(i in selected for i in a)])
                for i,k in enumerate(target):
                    if i not in selected:continue
                    j,err=selected[i]
                    rows.append([yr,kind,margin,k,j,err])
            if kind!='архив':continue
            for j,p in enumerate(z):
                hits=np.argsort(dist[:,j])
                def inside(r):
                    return ' '.join('%s=%.1f'%(target[i],dist[i,j])for i in hits if dist[i,j]<=r)
                others.append([yr,j,*pixels[j],*en(p),inside(15),inside(25),inside(40)])
            for k in N+L:
                i=target.index(k);j=int(np.argmin(dist[i]))
                alts=[pr(np.linalg.inv(b),pixels[[j]])[0]for a,b in versions(yr)]
                errs=np.linalg.norm(np.array(alts)-pts[i],axis=1)
                diags.append([yr,k,j,dist[i,j],errs[1],errs[2:].min(),errs[2:].max(),
                       ' '.join(str(v)for v in np.argsort(dist[i])if dist[i,v]<=25)])
            plots.append(z)
    out('sport-checks.csv',ctrl,'map control value')
    out('sport-choices.csv',others,'map mark col row e n within15 within25 within40')
    out('sport-shifts.csv',diags,'map id nearest distance alt_ETAK min_LOO max_LOO marks25')
    out('sport-counts.csv',variants,'map method radius subset single both among75')
    out('sport-assignments.csv',rows,'map method radius id mark distance')
    print('Изменение между переизданиями, после удаления подобия',np.quantile(np.linalg.norm(plots[1]-pr(fit(*plots),plots[0]),axis=1),[.5,.9,1]))
def simulation():
    selection=es([xy[k] for k in N+L]);center=selection.mean(0)
    rng=np.random.default_rng(9210)
    ang=rng.uniform(-np.pi,np.pi,20000)
    phi=rng.uniform(0,2*np.pi,len(ang))
    radii=np.sqrt(rng.uniform(30**2,110**2,len(ang)))
    ts=np.stack([radii*np.cos(phi),radii*np.sin(phi)],1)
    rot=np.array([np.cos(ang),-np.sin(ang),np.sin(ang),np.cos(ang)]).T.reshape(-1,2,2)
    trials={'с поворотом':(selection-center)@rot+center+ts[:,None,:],
            'только сдвиг':selection+ts[:,None,:],
            'только поворот':(selection-center)@rot+center}
    yr=1992
    z=pr(np.linalg.inv(dict(versions(yr))['архив']),records(yr)[2])
    outp=[]
    for mode,P in trials.items():
        stats0=defaultdict(list)
        for q in P:
            for t in (10,15,25):
                m=match(q,z,t)
                stats0[t].append((len(m),sum(j<9 for j in m),sum(j>=9 for j in m)))
        for t in (10,15,25):
            m=match(selection,z,t)
            real=(len(m),sum(j<9 for j in m),sum(j>=9 for j in m))
            for i,label in enumerate(('оба','N','L')):
                trial=np.array(stats0[t])[:,i]
                outp.append([mode,t,label,real[i],len(trial),np.median(trial),np.quantile(trial,.95),np.sum(trial>=real[i]),trial.max()])
    out('sport-null.csv',outp,'mode radius subset found n median q95 ge max')
def separate():
    """Оставляем N и карту на месте. Проверяем L на свободных знаках. Центр L сохраняется в одной из серий."""
    trial=[]
    z=pr(np.linalg.inv(dict(versions(1992))['архив']),records(1992)[2])
    ns,ls=[es([xy[k]for k in q]) for q in (N,L)]
    center=ls.mean(0)
    rng=np.random.default_rng(92101)
    samples=20000
    angles=rng.uniform(-np.pi,np.pi,samples)
    rot=np.array([np.cos(angles),-np.sin(angles),np.sin(angles),np.cos(angles)]).T.reshape(-1,2,2)
    shift=rng.uniform(-45,45,(samples,1,2))
    for margin in [10,15,25]:
        occupied=set(v[0]for v in match(ns,z,margin).values())
        rest=np.delete(z,sorted(occupied),axis=0)
        observed=len(match(ls,rest,margin))
        for mode,pp in [('поворот L',(ls-center)@rot+center),('малый сдвиг L',ls+shift)]:
            x=np.array([len(match(p,rest,margin))for p in pp])
            move=np.sqrt(np.mean(np.sum((pp-ls)**2,axis=-1),axis=1))
            for minimum in [0,15]:
                a=x[move>=minimum]
                trial.append([mode,minimum,margin,observed,len(a),np.median(a),np.percentile(a,95),sum(a>=observed),max(a)])
    out('sport-L.csv',trial,'mode min_rms radius observed n median q95 ge max')
if __name__=='__main__':
    run()
    simulation()
    separate()
