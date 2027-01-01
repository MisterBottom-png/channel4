"""Второй путь проверки ранней даты. Проверка отклонённых последних возвратов, без правки исходной классификации."""
from ground import *
from scipy.spatial.distance import pdist,cdist
from itertools import product
def hit_test(loc,base,ref19,ref21,record=False):
    a=loc[np.isin(loc[:,3],(2,8))]
    b,s,n=plane(a[:,:3],9,15,False)
    if n<24 or s>.28:return None,None
    v=loc[(loc[:,5]==loc[:,6])&(np.hypot(*loc[:,:2].T)<12)]
    z=residual(v,b)
    fit=np.column_stack([along(g,*v[:,:2].T)for g in (ref19,ref21)])
    low=(np.max(fit,axis=1)<-.30)&(z<=-.35)
    d=np.max(abs(fit-z[:,None]),axis=1)
    part=v[low]
    def rule(t):
        m=low&(d<=t)
        xx=v[m]
        span=float(pdist(xx[:,:2]).max())if len(xx)>1 else 0
        # Минимум три пятна, два различных времени и дистанция вдоль поверхности в плане.
        ns=len(np.unique(np.round(xx[:,:2]/.7),axis=0))
        yes=(ns>=3 and len(np.unique(xx[:,4]))>=2 and span>=2.2 and m.sum()>=.67*low.sum())
        return int(yes),int(m.sum()),span
    yes,nok,span=rule(.30)
    good=low&(d<=.30)
    note=[]
    if record:
        for i in np.flatnonzero(low):
            x,y,h,c,t,r,q,p=v[i]
            note.append([*base,x,y,h,int(c),round(t,5),int(r),int(q),int(p),z[i],*fit[i],d[i]])
    return dict(n0=n,rms_robust=s,low=len(part),agree=nok,of_2_8=int((good&np.isin(v[:,3],(2,8))).sum()),
                of_7=int((good&(v[:,3]==7)).sum()),times=len(np.unique(v[good,4])),span=span,
                median_max_delta=np.median(d[low])if low.any()else np.nan,
                pass20=rule(.20)[0],pass30=yes,pass40=rule(.40)[0]),note
def sample(a):
    p=points(a,None)
    return np.column_stack((p,*[a[c]for c in ['c','t','rn','nr','p']]))
def run():
    rows=[];detail=[];summary=[]
    refs={k:[getgrid(k,y)['g'] for y in years]for k in names}
    for st in dates[:4]:
        for sh in clusters:
            a=cloud(sh,st)
            assert a['hcount']<10000000
            p=sample(a)
            tree=cKDTree(p[:,:2])
            for k in names:
                if sheet(k)!=sh:continue
                def test(pos,rec=False):
                    z=p[tree.query_ball_point(pos,15.1)].copy()
                    z[:,:2]-=pos
                    return hit_test(z,(k,st),*refs[k],record=rec)
                result,pts=test(xy[k],True)
                if result is None:continue
                detail.extend(pts)
                counts=np.zeros(4,int)
                for radius,beta in product((19,35,52),range(0,360,15)):
                    pos=xy[k]+radius*unit(beta)
                    if not (16<pos[0]%1000<984 and 16<pos[1]%1000<984) or np.any(abs(pos-[a['x0'],a['y0']])>[223,209]):continue
                    other,_=test(pos)
                    if other:counts+=[1,other['pass20'],other['pass30'],other['pass40']]
                rows.append(dict(id=k,series=st,**result,ncontrol=counts[0],ctrl20=counts[1],ctrl30=counts[2],ctrl40=counts[3]))
        print(st,[r['id']for r in rows if r['series']==st and r['pass30']],flush=True)
    out('returns.csv',rows)
    out('return-xyz.csv',detail,'id series east north z cls time return nreturn source dz ref19 ref21 max_delta',5)
def center_A():
    rows=[]
    # Пять опубликованных координат 2013, без подбора положения по данным 2014.
    sites=np.array([[float(r[j])for j in ('metres_east_of_A','metres_north_of_A')]for r in read(I/'data/a5.csv')])
    for st in dates:
        a=cloud('597640',st)
        m=np.hypot(a['x']+a['x0']-xy['A'][0],a['y']+a['y0']-xy['A'][1])<17
        p=sample({**a,**{j:a[j][m] for j in ('x','y','z','c','p','t','nr','rn')}})
        p[:,:2]-=xy['A']
        r=np.linalg.norm(p[:,:2],axis=1)
        cl=np.isin(p[:,3],[2,8])
        b,s,n=plane(p[cl,:3],9,15)
        z=residual(p,b)
        near=cdist(sites,p[:,:2])
        low=np.argsort(np.where(r<3,z,np.inf))
        c=r<3
        ans=dict(series=st,ring=n,sigma_ring=s,ground_at_A=b[2],all_inside=c.sum(),ground_inside=(cl&c).sum(),
                 min_all=z[low[0]],lowest_class=int(p[low[0],3]),below_090=(c&(z<=-.90)).sum(),
                 min_accepted=z[cl&c].min()if (cl&c).any()else np.nan,highest=z[c].max())
        for size in (.6,1.0,1.5):
            best=np.min(np.where(near<=size,z,np.inf),axis=1)
            label=str(int(size*100))
            ans['covered'+label]=int(np.isfinite(best).sum())
            ans['median_min'+label]=np.median(best[np.isfinite(best)])if np.isfinite(best).any()else np.nan
            if size==1.:
                for i,q in enumerate(best,1):ans['min1_site'+str(i)]=q
        rows.append(ans)
    out('all-A.csv',rows)
if __name__=='__main__':
    run()
    center_A()
