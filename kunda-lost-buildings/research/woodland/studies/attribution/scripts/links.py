"""Все 81 пары. Геометрия, свободный выбор соседа и обязательное соответствие."""
from place_model import *
from axles import roadsets
from collections import Counter
import itertools
from shapely.geometry import Point,LineString
variants=['TIN','сырой','1м','2.4м']
aka={'TIN':'low_deg','сырой':'raw_deg','1м':'полоса','2.4м':'техника'}
def headings(ids,y,typ):
    if typ in ['TIN','сырой','ось']:
        rows={r['id']:float(r[aka.get(typ,'axis_deg')])for r in dt('baseline')if int(r['year'])==y and r['id']in ids}
    else:rows={r['id']:float(r['angle'])for r in dt('rim-detail')if int(r['year'])==y and r['path']==aka[typ]}
    return np.array([rows[k]for k in ids])
def measure(p):
    vec=p[:,None,9:,:2]-p[:,:9,None,:2]
    d=np.hypot(*np.moveaxis(vec,-1,0))
    return d,az(vec[...,0],vec[...,1])
def angles(b,head):
    return diff(b,head[:,:9,None]),diff(b+180,head[:,None,9:])
def paired(d,b,head):
    u,v=angles(b,head)
    worst=np.maximum(u,v)
    miss=d*(2*np.sin(np.deg2rad(worst)/2))
    return u,v,worst,miss
def assign(a):
    rows,cols=linear_sum_assignment(a)
    return a[rows,cols].sum(),cols
def optimal_limit(a):
    q=np.unique(a)
    l,r=0,len(q)-1
    while l<r:
        i=(r+l)//2
        if assign(a>q[i])[0]==0:r=i
        else:l=i+1
    return q[l]
def rot(d,p,code,rng=None):
    if code=='азимут':return np.broadcast_to(d[None,:],p.shape[:2])
    if code=='к пути':return (d[None,:]+p[:,:,2]-r0[:,1])%360
    if code=='обмен':
        ix=np.hstack([np.argsort(rng.random((len(p),9)),axis=1)+j for j in [0,9]])
        return d[ix]
    raise ValueError(code)
real=np.c_[basepts,r0[:,1]][None,...]
di,bi=measure(real)
d,b=di[0],bi[0]
true_limit=optimal_limit(d)
def cross(g,h):
    inter=g.intersection(h)
    if inter.is_empty:return 0
    return len(shapely.get_parts(inter))
def trace(a,t,network,limit):
    ray=LineString([a,a+limit*unit(t)])
    obj=[]
    for name,g in network:
        inter=ray.intersection(g)
        if inter.is_empty:continue
        for p in shapely.get_parts(inter):
            if p.geom_type=='Point':
                obj.append((ray.project(p),name,p))
    if not obj:return np.nan,'',Point()
    return sorted(obj,key=lambda r:r[0])[0]
def write_links():
    rows=[];crossings=[];pairs=[]
    nets=roadsets()
    total,ass=assign(d)
    m=np.argmin(d,axis=1);p=np.argmin(d,axis=0)
    for i,k in enumerate(N):
        pairs.append([k,L[ass[i]],d[i,ass[i]],L[m[i]],d[i,m[i]],int(p[m[i]]==i),
                     ' '.join(L[j]for j in np.where(d[i]<=30)[0]),' '.join(L[j]for j in np.where(p==i)[0])])
    out('match.csv',pairs,'N assigned dist_m closest closest_m mutual L30 L_choose_N')
    for i,j in itertools.product(range(9),repeat=2):
        k,l=N[i],L[j]
        line=LineString([xy[k],xy[l]])
        for label,paths in nets.items():
            road=[n for n,g in paths if cross(line,g)]
            a1,g1,x1,ang1,foot1=road_at(xy[k],paths)
            a2,g2,x2,ang2,foot2=road_at(xy[l],paths)
            crossings.append([k,l,label,' '.join(road),a1,a2,x1,x2,np.linalg.norm(foot1-foot2)])
    out('crossings.csv',crossings,'N L network intersects nearest_N nearest_L d_N_m d_L_m foot_difference_m')
    for typ,y in itertools.product(variants,years):
        hd=headings(wn,y,typ)
        u,v,w,c=paired(di,bi,hd[None,:])
        u,v,w,c=u[0],v[0],w[0],c[0]
        for i,j in itertools.product(range(9),repeat=2):
            k,l=N[i],L[j]
            n,z=hd[i],hd[j+9]
            t,r,p=trace(xy[k],n,nets['ETAK'],d[i,j])
            t1,r1,p1=trace(xy[l],z,nets['ETAK'],d[i,j])
            rows.append([k,l,y,typ,d[i,j],b[i,j],(b[i,j]+180)%360,n,z,u[i,j],v[i,j],w[i,j],c[i,j],
                         int((c<c[i,j]).sum()+1),r,r1,t,t1,p.distance(p1)if r==r1 and r else np.nan])
    out('links.csv',rows,'N L year method dist_m N_to_L L_to_N N_low L_low delta_N delta_L worst_deg miss_m rank path1 path2 hit1_m hit2_m gap_m')
if __name__=='__main__':write_links()
