"""Проверка 26 знаков в обратную сторону, включая выемки ниже старого порога отбора."""
from running_map import *
from scipy.spatial import cKDTree
def relax(t,level=.45,crest=.18):
    a,b=[np.array([list(r.values())[1:]for r in read(I/f'data/belt{y}_{t}.csv')],float)for y in years]
    d,j=cKDTree(b[:,:2]).query(a[:,:2]);q=b[j]
    m=(d<1.75)&(cKDTree(a[:,:2]).query(b[:,:2])[1][j]==np.arange(len(j)))
    for x in [a,q]:
        m&=(x[:,2]>=2)&(x[:,3]>=2)&(x[:,3]<24)&(x[:,4]<12)&(x[:,4]>.85)&(x[:,6]>.46)
        m&=(x[:,7]>=level)&(x[:,13]>2)&(x[:,8]>=crest)&(x[:,11]>.20)
    p=(a[m,:2]+q[m,:2])/2
    return p,a[m],q[m]
def check():
    rows=[];sensitivity=[];other=[]
    coords=np.array(list(screen.values()))
    def closest(v):
        x=np.linalg.norm(coords-v,axis=1);i=np.argmin(x)
        return list(screen)[i]if x[i]<1.75 else ''
    z=pr(np.linalg.inv(dict(versions(1992))['архив']),records(1992)[2])
    for t in (.18,.22,.28):
        for low,crest in [(.4,.14),(.45,.18),(.50,.22),(.55,.27)]:
            p,a,b=relax(t,low,crest)
            for margin in [10,15,20,25]:
                pairs=match(z,es(p),margin)
                sensitivity.append([t,low,crest,margin,len(p),len(pairs),' '.join(map(str,sorted(set(range(26))-set(pairs))))])
            if (low,crest)!=(.45,.18):continue
            for i,(j,d) in sorted(pairs.items()):
                rows.append([t,i,closest(p[j]),*p[j],d,np.linalg.norm(a[j,:2]-b[j,:2]),*a[j,2:9],*b[j,2:9]])
            if t==.22:
                tree=cKDTree(p)
                for i,u in enumerate(en(z)):
                    options=tree.query_ball_point(u,40)
                    for j in sorted(options,key=lambda k:np.linalg.norm(u-p[k])):
                        other.append([i,closest(p[j]),*p[j],np.linalg.norm(u-p[j])])
    out('sport-all.csv',rows,'contour mark id e n distance between_surveys '+' '.join(j+str(y) for y in (19,21) for j in ['area','length','width','bearing','fill','low','high']))
    out('sport-more.csv',other,'mark id e n distance')
    out('sport-sensitivity.csv',sensitivity,'contour min_low min_high radius pool paired missed')
def move():
    # Смещение всей группы знаков внутри прежней полосы. Без обрезания списка по плотности знаков.
    rng=np.random.default_rng(921002)
    p,a,b=relax(.22)
    z=pr(np.linalg.inv(dict(versions(1992))['архив']),records(1992)[2])
    center=z.mean(0)
    pos=es(p)
    count=20000
    ang=rng.uniform(-np.pi,np.pi,count);t=rng.uniform(-np.pi,np.pi,count)
    v=np.sqrt(rng.uniform(30**2,110**2,count))[:,None]*np.column_stack([np.cos(t),np.sin(t)])
    rot=np.array([np.cos(ang),-np.sin(ang),np.sin(ang),np.cos(ang)]).T.reshape(-1,2,2)
    result=[]
    for mode,P in [('с поворотом',(z-center)@rot+center+v[:,None,:]),('сдвиг',z+v[:,None,:])]:
        valid=(P[:,:,0].min(axis=1)>=160)&(P[:,:,0].max(axis=1)<1000)&(P[:,:,1].min(axis=1)>=-40)&(P[:,:,1].max(axis=1)<1250)
        for t in [10,15,25]:
            observed=len(match(z,pos,t))
            nums=np.array([len(match(u,pos,t))for u in P[valid]])
            result.append([mode,t,observed,len(nums),np.median(nums),np.percentile(nums,95),sum(nums>=observed),nums.max()])
    out('sport-all-null.csv',result,'mode margin observed n median q95 ge max')
if __name__=='__main__':check();move()
