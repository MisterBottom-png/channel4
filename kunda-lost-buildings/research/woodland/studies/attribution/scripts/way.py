"""От дна до первого пересечения с линией пути. Не проверяет проходимость грунта, лес и выезд на дорогу."""
from axles import *
dr=.2
run=np.arange(-8,451)*dr
# Нулевой отрезок, затем одна дуга (или прямая). В поперечнике ось, середины колей и края.
options=[(0,0,0)]+[(r,a,d)for r in [8,12,18]for a in [-120,-90,-60,-30,30,60,90,120]for d in [6,9,12]]
later=np.array([-1.25,-1.02,-.90,-.71,-.50,-.25,0,.25,.50,.71,.90,1.02,1.25])
def families(c,theta,options=options):
    r,a,d=np.array(options).T[:,:,None];phi=np.radians(abs(a));s=np.sign(a)
    alpha=np.minimum(phi,np.maximum(0,(run-d)/np.maximum(1,r)))
    front=np.maximum(0,run-d-r*phi)
    x=np.minimum(run,d)+r*np.sin(alpha)+np.cos(phi)*front
    y=s*(r*(1-np.cos(alpha))+np.sin(phi)*front)
    alpha=s*alpha
    p=np.stack(pos(theta,c,x,y),axis=-1)
    return p,theta+np.degrees(alpha)
def reach(path,net,c):
    # Первый контакт с осью независимо от того, пригодна ли сама линия на местности.
    line=shapely.linestrings(path)
    D=np.full(len(line),np.inf)
    roads=np.full(len(line),'',dtype='U14')
    for key,g in net:
        if g.distance(Point(c))>90:continue
        jj=np.where(shapely.intersects(line,g))[0]
        if not len(jj):continue
        cross,order=shapely.get_parts(shapely.intersection(line[jj],g),return_index=True)
        ll=shapely.get_type_id(cross)==1
        cross[ll]=shapely.get_point(cross[ll],0)
        l=shapely.line_locate_point(line[jj[order]],cross)+run[0]
        for j,h in zip(jj[order],l):
            if h<D[j]:roads[j]=key;D[j]=max(0.,h)
    return D,roads
def route_data(m,path,bearing):
    stencil=path[:,:,None,:]+later[None,None,:,None]*np.moveaxis(unit(bearing+90),0,-1)[:,:,None,:]
    z=surface(m,stencil)
    dist=surface(m,stencil,'near')
    full=np.ptp(z,axis=2)
    inner=np.ptp(z[:,:,2:-2],axis=2)
    left=z[:,:,3];right=z[:,:,-4]
    cross_slope=abs(left-right)/1.42
    med=(left+right)*.5
    def delay(a,n):
        return np.pad(a,((0,0),(n,0)),mode='constant',constant_values=0)
    def rate(t,n=10):
        return delay(abs(t[:,n:]-t[:,:-n])/(dr*n),n)
    def higher(a,b):return np.maximum(a,b)
    # насколько середина колеи выше хорды 3.2 м, приближённо для осевой базы 3.34 м
    def hump(t):return delay(t[:,8:-8]-.5*(t[:,:-16]+t[:,16:]),16)
    def edge(z,n=10):return delay(np.max(abs(z[:,n:]-z[:,:-n]),axis=2)/(dr*n),n)
    def mx(a):return np.maximum.accumulate(a,axis=1)
    long2=higher(rate(left),rate(right));tilt=higher(long2,cross_slope)
    dict0=dict(step2=long2,step1=higher(rate(left,5),rate(right,5)),cross=cross_slope,
               hump=higher(hump(left),hump(right)),score=tilt,peak18=inner,peak25=full,
               step18=edge(z[:,:,2:-2]),step25=edge(z),gap=dist.max(axis=2),mean_grade=rate(med))
    return {nm:mx(a)for nm,a in dict0.items()},med,dist
def neighbours(k,path):
    others=[loc[j]for j in (N+L+['M3']if nside(k)else S+['G'])if j!=k]
    tree=cKDTree(others)
    d,idx=tree.query(path)
    return np.minimum.accumulate(d,axis=1)
def drive(row,m,networks,heading=None):
    k=row['id'];y=row['year'];c=xyz(row,'e_m','n_m')
    theta=float(row['face'] if heading is None else heading)
    for way in [0,1]:
        t=(theta+way*180)%360
        p,b=families(c,t)
        pack,median,dist=route_data(m,p,b)
        sep=neighbours(k,p)
        for network,net in networks.items():
            direct=min(g.distance(Point(c))for _,g in net)
            d,rd=reach(p,net,c)
            j=np.searchsorted(run,d-.001).clip(0,len(run)-1);i=np.arange(len(p))
            mx=pack['score'][i,j]
            # Попадания в центр и крайне близкие исторические линии оставлены как флаг перекрытия.
            valid=np.isfinite(mx)&np.isfinite(d)&(d>=3)&(sep[i,j]>5)&(pack['gap'][i,j]<=1.5)
            for scheme in ['прямая','дуга','ближний']:
                if scheme=='ближний' and network!='ETAK':continue
                eligible=valid.copy()
                if scheme=='прямая':eligible[1:]=False
                if scheme=='ближний':eligible&=(d<=direct*1.6+5)&(pack['gap'][i,j]<.75)
                ii=np.where(eligible)[0]
                outrow=dict(id=k,year=y,map=network,pose='площадка'if heading is None else 'по проходу',
                            side='оборот'if way else 'низ',dir=t,model=scheme,nearest=direct,
                            possible=len(ii),straight_to=rd[0],straight_dist=d[0],near3=int(direct<3))
                if len(ii):
                    idx=min(ii,key=lambda r:(mx[r],d[r]))
                    ix=j[idx]
                    pr=pack['score'][idx]
                    rad0,ang0,start0=options[idx]
                    h=min(ix,np.searchsorted(run,8.5))
                    outrow.update(target=rd[idx],length=d[idx],R=rad0,bend=ang0,begin=start0,
                                  hit_e=p[idx,ix,0],hit_n=p[idx,ix,1],min_other_m=sep[idx,ix],
                                  rise=median[idx,ix]-median[idx,8],inside_score=pr[h],
                                  worst_m=run[np.argmax(pr[:ix+1])],
                                  **{name:arr[idx,ix]for name,arr in pack.items()})
                yield outrow
def runall():
    networks=roadsets()
    rows=[]
    for y in years:
        for side in 'NS':
            m=smooth(area(side,y))
            for r in dt('axles'):
                k=r['id']
                if r['template']!='ступицы'or int(r['year'])!=y or nside(k)!=(side=='N'):continue
                nets=networks if k in L+['M3']else {'ETAK':networks['ETAK']}
                rows.extend(drive(r,m,nets))
                rows.extend(drive(r,m,nets,heading=float(r['low'])))
            print(y,side,len(rows),flush=True)
    out('ways.csv',rows)
if __name__=='__main__':runall()
