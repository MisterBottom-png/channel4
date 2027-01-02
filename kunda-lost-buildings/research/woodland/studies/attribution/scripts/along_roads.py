"""Допустимые позиции при фиксированных условиях. Понижения валов при выборе площадок неизвестны."""
from area_grid import *
import shapely
from shapely.geometry import LineString
from scipy.spatial.distance import cdist,pdist
from scipy.optimize import linear_sum_assignment
originN=origin['N']
wn=N+L
basepts=np.array([xy[k]for k in wn])
ods=roads()
r0=np.array([road_at(p,ods)[2:4]for p in basepts])
loam=next(g for _,g in soil()if g.covers(Point(xy['N1'])))
def background(f,p):
    # 12 пар диаметральных проб на окружностях. Медиана оценок градиента и остаточного рельефа.
    a=unit(np.arange(0,360,15)).T
    res=[]
    for rad0 in [14.,19.,24.]:
        z=surface(f,p[:,None,:]+a[None,:,:]*rad0)
        q=(z[:,:12]-z[:,12:])/2.
        # Один вылет луча нежелателен. Медиана шести взаимно перпендикулярных пар.
        slopes=np.median(q[:,:6,None]*a[None,:6]+q[:,6:,None]*a[None,6:12],axis=1)/rad0
        err=z-np.median(z,axis=1)[:,None]-rad0*slopes@a.T
        res.append(np.c_[slopes,np.median(abs(err),axis=1)])
    return np.median(res,axis=0)
def roadcurve(g,p,d,sign):
    foot=g.interpolate(g.project(Point(p)))
    a=g.project(foot)
    pp=np.array(g.interpolate(a+.2).coords[0])-np.array(g.interpolate(a-.2).coords[0])
    dd=p-np.array(foot.coords[0])
    s0=np.sign(pp[0]*dd[1]-pp[1]*dd[0])
    side=sign*s0
    line=shapely.offset_curve(g,d*side,quad_segs=20)
    if line.length==0:return np.empty((0,2))
    t=np.arange(.125,line.length,.25)
    return shapely.get_coordinates(shapely.line_interpolate_point(line,t))
def on_line(g,p):
    q=shapely.points(p);d=shapely.line_locate_point(g,q)
    w=shapely.get_coordinates(shapely.line_interpolate_point(g,d))
    return np.column_stack([np.linalg.norm(w-p,axis=1),az(*(w-p).T)])
def valid_pts(g,p,d,sign):
    c=roadcurve(g,p,d,sign)
    if not len(c):return np.empty((0,4))
    c=c[(np.linalg.norm(c-originN,axis=1)<=162)&shapely.contains_xy(loam,*c.T)]
    if not len(c):return np.empty((0,4))
    q=on_line(g,c)
    mask=abs(q[:,0]-d)<.05
    vv=shapely.points(c)
    for _,v in ods:
        if v!=g and v.distance(Point(originN))<=d+162:mask&=shapely.distance(v,vv)>=q[:,0]-.00001
    return np.c_[c,q][mask]
def candidates():
    m=smooth(area('N',2021),.7)
    a0=background(m,basepts)
    assert np.all(shapely.contains_xy(loam,*basepts.T))
    ret=[];data={}
    for i,k in enumerate(wn):
        p=xy[k];props,line,d,t,_=road_at(p,ods)
        v=np.linalg.norm(a0[i,:2]);s0=a0[i,2]
        for sign in [1,-1]:
            q=valid_pts(line,p,d,sign)
            if not len(q):continue
            u=background(m,q[:,:2])
            grade=np.linalg.norm(u[:,:2],axis=1)
            dist=np.linalg.norm(q[:,:2]-originN,axis=1)
            ok=(abs(grade-v)<=.0075)&(u[:,2]<=max(.15,s0+.04))
            pts=np.c_[q,dist,grade,u,ok,np.full(len(q),sign)]
            data[k]=np.vstack([data.get(k,np.empty((0,pts.shape[1]))),pts])
            for R in [117,132,162]:
                b=(dist<=R)&ok
                if b.any():
                    ret.append(dict(id=k,road=props['etak_id'],side=sign,R=R,road_d_m=d,grade0=v,noise0=s0,
                        n=b.sum(),length_m=b.sum()*.25,min_shift_m=np.linalg.norm(q[b,:2]-p,axis=1).min(),
                        median_grade=np.median(grade[b]),grade_maxerr=np.max(abs(grade[b]-v)),
                        dist_maxerr=np.max(abs(q[b,2]-d)),max_turn=np.max(diff(q[b,3],t))))
    out('pools.csv',ret,nd=6)
    np.savez(C/'pools.npz',**data)
    for k in wn:
        print(k,' '.join(str([round(r['length_m']),round(float(r["min_shift_m"]),1)])for r in ret if r['id']==k and r['side']==1))
if __name__=='__main__':candidates()
