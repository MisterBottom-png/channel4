"""Насколько выделяется лучшая пара после просмотра всей группы? Сравнение с полными псевдогруппами."""
from links import *
def offsets(pos):
    v=np.array(next(g for a,g in ods if a['etak_id']==5107095).coords)
    yy=pos[:,:,1]-np.interp(pos[:,:,0],*v.T)
    return yy[:,:9,None]*yy[:,None,9:]<0
def layout(a):
    t1=a.min(axis=2);t2=a.min(axis=1)

    nn=np.arange(9)[None,:]
    count=(a.argmin(axis=1)[:,:,None]==nn[:,None,:]).sum(1)
    mutual=(np.take_along_axis(a.argmin(axis=1),a.argmin(axis=2),axis=1)==nn).sum(1)
    lone=t1.max(1)
    cost=np.array([assign(x)[0]/9 for x in a])
    feasible=np.array([assign(x>true_limit+1.e-6)[0]==0 for x in a],int)
    tri=np.partition(a,2,axis=2)[:,:,2].min(1)
    return dict(nearest_N=t1.mean(1),nearest_L=t2.mean(1),isolation=lone,
                opt=cost,penalty=cost-t2.mean(1),max_feasible=feasible,
                paired=mutual,distinct=(count>0).sum(1),maxLperN=count.max(1),
                min_radius3=tri,spread=lone-tri,
                two30=(((a<=30).sum(2))>=2).sum(1),
                close30=(t1<=30).sum(1),alls30=(a<=30).sum((1,2)))
def pack(stat,label,actual,v):
    a=float(actual);v=np.asarray(v,float)
    return dict(variant=label,key=stat,value=a,n=len(v),le=np.sum(v<=a+1.e-7),ge=np.sum(v>=a-1.e-7),
                q05=np.percentile(v,5),q50=np.percentile(v,50),q95=np.percentile(v,95))
def top(a,phi,hh,crosses):
    u,v,w,c=paired(a,phi,hh)
    def min2(arr):return arr.min(axis=(1,2))
    ans={'chord':min2(c),'free_angle':min2(w),'N3L2':c[:,2,1],'exact81':min2(np.maximum(u/7.24101,v/2.24101)+(a>32.4929)*1000),
         'ray81':min2(np.maximum(w/7.24101,a/32.4929)),
         'balanced':min2(w+a/5.),'count20':((w<=20)&(a<=50)).sum((1,2)),
         'friendly':min2(np.where(crosses,c,1000)),
         'nearest_angle':np.take_along_axis(w,a.argmin(1)[:,None,:],axis=1).mean((1,2)),
         'all':c.min(axis=1).mean(1)}
    return ans,c
def rowlist(z):
    return {k:x[0]for k,x in z.items()}
def run():
    actual=rowlist(layout(di));a=offsets(real)
    names0=['TIN','1м','2.4м','сырой']
    allheads={(typ,y):headings(wn,y,typ)for typ in names0 for y in years}
    oa={key:top(di,bi,h[None,:],a)for key,h in allheads.items()}
    for key in oa:
        oa[key][0].update(dict(both=np.maximum(oa[key[0],2019][1],oa[key[0],2021][1]).min((1,2))))
    results=[];metrics=[];hist=[]
    for i,(tag,spec)in enumerate(models.items()):
        z=np.load(C/f'nl{i}-20000.npz')
        p=z['pos'];rng=np.random.default_rng(4137+i)
        assert np.all(np.array(spec,dtype=str)==z['params'])
        d1,b1=measure(p)
        cross1=offsets(p)
        vv=layout(d1)
        for label,v in vv.items():metrics.append(pack(label,tag,actual[label],v))
        joint=(vv['isolation']>=actual['isolation'])&(vv['min_radius3']<=actual['min_radius3'])
        metrics.append(pack('crowd_and_lone',tag,1,joint))
        jobs=['к пути','азимут','обмен'] if i==0 or i==7 else ['к пути']
        for job in jobs:
            for typ in (names0 if i==0 else names0[:2]):
                tmp={}
                # Для обмена используем одну перестановку на два года.
                seed=rng.integers(10**9)
                for year in years:
                    hd=rot(allheads[typ,year],p,job,np.random.default_rng(seed))
                    tmp[year]=top(d1,b1,hd,cross1)
                both=np.maximum(tmp[2019][1],tmp[2021][1]).min((1,2))
                for year in years:
                    vector=tmp[year][0]
                    vector.update(both=both)
                    for key,v in vector.items():
                        if key in ['exact81','ray81']and(typ!='TIN'or year!=2021):continue
                        if key=='both'and year==2019:continue
                        obs=oa[typ,year][0][key][0]
                        results.append(dict(year=year,method=typ,mode=job,**pack(key,tag,obs,v)))
                    if i==0 and job=='к пути' and typ=='TIN'and year==2021:
                        for name,a0 in dict(best=vector['chord'],named=vector['N3L2'],
                                opt=vv['opt'],near=vv['nearest_L'],cost=vv['penalty'],third=vv['min_radius3']).items():
                            for v0 in np.arange(0,120,.5):
                                hist.append([name,v0,np.mean(a0<=v0)])
                del tmp
        print(tag,flush=True)
    out('links-null.csv',results,nd=6)
    out('layout-null.csv',metrics,nd=6)
    out('links-ecdf.csv',hist,'variable value cdf',nd=5)
if __name__=='__main__':run()
