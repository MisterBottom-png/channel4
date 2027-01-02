"""Воспроизвести ограничение отбора L около контура N (investigation/scripts/pairs.py).
Для первой проверки фиксируем всю группу N. При перемещении N каждый раз новое окно."""
from links_test import *
def condition(p):
    hull=shapely.convex_hull(shapely.multipoints(p[:,:9,:2]))
    distances=shapely.distance(hull[:,None],shapely.points(p[:,9:,:2]))
    return distances.max(axis=1)<=50
def fixed(rng,n,sepN=12,sepL=16,mode='same'):
    # Полностью помещается в круг R=162, дальний центр N1 на 111,73 м от начала.
    ps=pools(162,mode)
    h=shapely.convex_hull(shapely.multipoints(basepts[:9]))
    q=[];lengths=[]
    for a0 in ps[9:]:
        w=shapely.distance(h,shapely.points(a0[:,:2]))<=50
        keep=w&(cdist(a0[:,:2],basepts[:9]).min(axis=1)>=sepN)
        q.append(a0[keep])
        lengths.append((.25*w.sum(),.25*keep.sum()))
    draw,rate=random_group(q,n,sepL,rng)
    alt=real.repeat(n,axis=0);alt[:,9:,:]=draw
    assert condition(alt).all()
    return alt,lengths,rate
def share_shift(n,rng):
    # Один и тот же сдвиг пикетажа на тропе для всех семи L, другой на правой дороге для двух.
    from shapely import points as makepoints
    lifted=[]
    for k in L:
        a,g,d,t,f=road_at(xy[k],ods)
        lifted.append((a['etak_id'],g.project(Point(f)),g))
    h=shapely.convex_hull(shapely.multipoints(basepts[:9]))
    ps=pools(162,'same')[9:]
    groups=[]
    for key in [5107095,5063426]:
        ix=[i for i,(road,_,_)in enumerate(lifted)if road==key]
        buckets=[]
        for i in ix:
            code,s0,g=lifted[i]
            p=ps[i];mp=makepoints(p[:,:2])
            st=shapely.line_locate_point(g,mp)
            ok=(shapely.distance(h,mp)<=50)&(cdist(p[:,:2],basepts[:9]).min(axis=1)>=12.)
            buckets.append((p[ok],st[ok]-s0))
        shifts=np.arange(-120,120.01,.25)
        ind=[];valid=np.ones(len(shifts),bool)
        for q,dd in buckets:
            j=abs(dd[:,None]-shifts).argmin(axis=0)
            ind.append(q[j])
            valid&=abs(dd[j]-shifts)<=.26
        print('сдвиг',key,valid.sum(),min(shifts[valid]),max(shifts[valid]),flush=True)
        groups.append((ix,np.stack(ind,axis=1)[valid],shifts[valid]))
    # Полный перебор по шагу 25 см, повторные позиции на вершинах допускаются.
    x=np.array(list(itertools.product(*[range(len(g[1]))for g in groups])))
    pos=real.repeat(len(x),axis=0)
    for j,(ix,q,t)in enumerate(groups):
        pos[:,9+np.array(ix)]=q[x[:,j]]
    i,j=np.triu_indices(9,1)
    dist=np.linalg.norm(pos[:,i+9,:2]-pos[:,j+9,:2],axis=2)
    ok=(dist.min(axis=1)>=16)
    print('всего сдвигов',ok.sum(),flush=True)
    return pos[ok]
def table_all():
    metrics=[];rows=[];lens=[]
    x0=rowlist(layout(di));head=headings(wn,2021,'TIN')
    orig,c=top(di,bi,head[None,:],offsets(real))
    def write(label,q,denom,job='к пути'):
        d,b=measure(q);cross=offsets(q)
        vv=layout(d)
        for k,a in vv.items():metrics.append(pack(k,label,x0[k],a)|dict(draws=denom))
        for mode in ([job,'азимут']if label=='N фикс.'else [job]):
            hd=rot(head,q,mode)
            v,miss=top(d,b,hd,cross)
            for k,ar in v.items():rows.append(dict(mode=mode,**pack(k,label,orig[k][0],ar)))
            for da,dist in [(7.25,32.5),(8,33),(10,35),(12,40),(15,45),(20,50),(20,70)]:
                w=np.maximum(*angles(b,hd))
                vals=((w<=da)&(d<=dist)).any((1,2))
                rows.append(dict(mode=mode,**pack('up_to_'+str(da)+'_'+str(dist),label,1,vals)))
        print(label,len(q),int((vv['nearest_L']<=x0['nearest_L']).sum()),int((miss.min((1,2))<=c.min()).sum()),flush=True)
    for i,(label,n0,l0,mode)in enumerate([('N фикс.',12,16,'same'),('N плотно',10,10,'same'),
                        ('N реже',19,19,'same'),('N обе стороны',12,16,'both')]):
        q,lens0,rate=fixed(np.random.default_rng(4110+i),20000,n0,l0,mode)
        for k,(a,b)in zip(L,lens0):lens.append([label,k,a,b,rate])
        write(label,q,len(q))
    for j,(label,spec)in enumerate(models.items()):
        q=np.load(C/f'nl{j}-20000.npz')['pos'];valid=condition(q)
        write('контур '+label,q[valid],len(q))
    q=share_shift(None,None)
    write('совместный сдвиг',q,len(q))
    out('condition-layout.csv',metrics,nd=6)
    out('condition-links.csv',rows,nd=6)
    out('condition-lengths.csv',lens,'case id length_before_m length_after_m yield_ratio')
if __name__=='__main__':table_all()
