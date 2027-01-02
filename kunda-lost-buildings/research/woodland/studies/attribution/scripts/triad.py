"""Попадает ли луч из одной ямы ещё в две? Учёт выбора начала и двух целей после просмотра."""
from aims_test import *
import math
grps=[N,L,S]
base=N+L+S
labels0={r['row']:xyz(r,'E','N')for r in dt('area-key')}
def collections():
    yield '57',labels0
    yield 'центры',dict(labels0)|{k:allpoints[k]for k in labels0 if k in allpoints}
    yield '75+',dict(allpoints)|labels0
    for field in ['mild','clear','core']:
        d={}
        for i,r in enumerate(dt('area-matches'),2):
            if r['level']!='0.22'or int(r[field])==0:continue
            d[r['known']or f'стр.{i}']=xyz(r,'E','N')
        yield field,d
def floors(year):
    data0={r['id']:xyz(r,'floorE','floorN')for r in dt('ground-check')if int(r['year'])==year}
    return np.array([xy[k]+data0[k] for k in base])
def specs():
    for k,m in collections():yield k,m,65.,np.array([xy[k]for k in base])
    for limit in [55,90.,120.,160.]:
        yield f'дальность_{int(limit)}',labels0,limit,np.array([xy[k]for k in base])
    for y in years:
        yield 'дно '+str(y),labels0,65.,floors(y)
    yield 'из контура',labels0,65.,np.array([labels0[k]for k in base])
def offers(names0,points,p,rad0):
    # Другие центры по ходу одного луча. Окно охватывает исходное наблюдение. Разнос отдельных провалов ≥7,5 м.
    u=points-p
    d=np.linalg.norm(u,axis=1)
    ang=az(*u.T)
    ids=np.where((d>=7.5)&(d<=rad0))[0]
    ii,jj=np.triu_indices(len(ids),1)
    a=ids[ii];b=ids[jj]
    ok=np.linalg.norm(points[a]-points[b],axis=1)>=7.5
    i,j=np.where(d[a]<=d[b],a,b),np.where(d[a]<=d[b],b,a)
    i,j=i[ok],j[ok]
    return np.c_[ang[i],ang[j]],[(names0[k],names0[l],d[k],d[l])for k,l in zip(i,j)]
def calc(x,bear,details=False):
    a=x[...,None]
    if not len(bear):return np.zeros(x.shape)+181
    result=np.full(x.shape,181.)
    best=np.zeros(x.shape,int)
    for i,chunk in enumerate(np.array_split(bear,math.ceil(len(bear)/10.))):
        s=np.maximum(diff(a,chunk[:,0]),diff(a,chunk[:,1]))
        score=s.min(-1)
        if details:
            assert len(bear)<=10
            return score,s.argmin(-1)
        result=np.minimum(result,score)
    return result
def triads():
    summary=[];tab=[];details=[];prob=[]
    angles=np.array([hv(t,base,y) for t,y in product(variants+['az7','az9'],years)])
    h0=hv('1м',base,2021)
    n0=np.arange(3600)*.1
    for tag,m,rmax,orig in specs():
        choices=[offers(list(m),np.array(list(m.values())),p,rmax)for p in orig]
        z=np.array([calc(h0,a)for a,j in choices])
        # По всем годам и методам одновременно. Меняем расположение всех замеров одной ямы вместе.
        z12=np.array([np.min(calc(angles,a),axis=0)for a,j in choices])
        r=np.array([calc(n0+h0[i],a)for i,(a,j)in enumerate(choices)])
        # Пересчёт поворота на 1° без подгонки к направлению F.
        allrot=np.array([np.min(calc(angles[:,i,None]+n0[None,::10],a),axis=0)for i,(a,j)in enumerate(choices)])
        if tag in ['57','центры','из контура','дно 2019','дно 2021']:
            for i,(a,j)in enumerate(choices):
                for (u,v),(s,t,ds,dt0)in zip(a,j):
                    h=h0[i]
                    if tag not in ['57','дно 2021'] and base[i]!='F':continue
                    tab.append([tag,base[i],s,t,h,u,v,ds,dt0,diff(h,u),diff(h,v),np.sin(np.radians(u-h))*ds,np.sin(np.radians(v-h))*dt0,max(diff(h,u),diff(h,v))])
                if base[i]=='F':
                    for r0,(method,yr) in zip(angles,product(variants+['az7','az9'],years)):
                        for (u,v),(s,t,ds,dt0)in zip(a,j):
                            if s=='стр.1024'and t=='T68':
                                h=r0[i]
                                details.append([tag,yr,method,h,u,v,diff(h,u),diff(h,v),np.sin(np.radians(u-h))*ds,np.sin(np.radians(v-h))*dt0])
        for method,scores,rotation in [('1м',z,r),('все',z12,allrot)]:
            now=np.diag(scores)
            for key,lim in [('F',now[-1]),('лучший',now.min()),('2°',2),('5°',5)]:
                if lim>=180:continue
                passall=1.;attrs={}
                for ids1 in grps:
                    ids=[base.index(q)for q in ids1]
                    grp=ids1[0][:1]
                    keep=scores[np.ix_(ids,ids)]<=lim+1.e-7
                    p=allperms(len(ids))
                    hit=keep[np.arange(len(ids)),p].any(axis=1)
                    passall*=1.-hit.mean()
                    attrs[grp]=hit.mean()
                    if tag=='57':
                        prob.append(dict(method=method,test=key,deg=lim,group=group(ids1[0]),same=np.sum(hit),n=len(p),
                                       anyrot=np.sum(rotation[ids].min(axis=0)<=lim+1.e-7),nrot=rotation.shape[1]))
                summary.append(dict(set=tag,n=len(m),r=rmax,method=method,test=key,deg=lim,winner=base[now.argmin()],
                     count=np.sum(now<=lim+1.e-7),n_pairs=sum(len(x)for x,_ in choices),rotate=np.mean(rotation.min(0)<=lim+1.e-7),
                     perm=1-passall,permN=attrs['N'],permL=attrs['L'],permS=attrs['A']))
        print(tag,flush=True)
    out('triad-angles.csv',tab,'sample origin near far direction a1 a2 r1 r2 error1 error2 off1 off2 max_error')
    out('triad-method.csv',details,'sample year method direction a1 a2 error1 error2 off1 off2')
    out('triad-test.csv',summary,nd=6)
    out('triad-nulls.csv',prob,nd=6)
if __name__=='__main__':triads()
