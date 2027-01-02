"""F, соседний малый объект, тропа и T68. Низкое место и связность проверяются раздельно."""
from triad import *
from area_time import pieces,surface,known,area,smooth,bare,clusters,dates
from rim import getgrid,centres,ndi
def ray(c,angle,r,t):
    return c+np.multiply.outer(r,unit(angle))[:,None,:]+np.multiply.outer(t,unit(angle+90))[None,:,:]
def axes():
    p=xy['F'];q=labels0['T68'];b=az(*(q-p))
    yield 'из каталога',p,318.
    yield 'к T68',p,b
    yield 'против',p,138.
    for y in years:
        yield 'от дна '+str(y),p+centres(getgrid('F',y)['g'])[2],318.
    yield 'по лучу',p,313.
    yield 'от T68',allpoints['T68'],az(*(p-allpoints['T68']))
def longest(mark):
    a=0;m=0
    for v in mark:
        if v:a+=1
        else:a=0
        m=max(m,a)
    return m*.2
def samples():
    angles=[];result=[];sections=[];paths=[]
    for kind,p,b in axes():
        for label in ('стр.1024','T68','G'):
            q=labels0[label]
            angles.append([kind,*p,b,label,*q,az(*(q-p)),np.linalg.norm(q-p),unit(b)@(q-p),unit(b+90)@(q-p)])
    out('corridor-rays.csv',angles,'method E N direction point targetE targetN heading dist along lateral')
    t=np.arange(-35,36)*.2
    for year in years:
        f=pieces('S',year);f['h']=f['g']+f['trend']
        for kind,p,b in axes():
            back=kind=='против'
            r=np.arange(0,390 if back else 306)*.2
            q=ray(p,b,r,t)
            h=surface(f,q,'g')
            z=surface(f,q,'h')
            near=surface(f,q,'nearest')
            # Средняя полоса фактически пять ячеек по 20 см, сечения симметричны.
            use=abs(t)<.5
            v=np.median(h[:,use],axis=1)
            raw=np.median(z[:,use],axis=1)
            sides=[np.median(h[:,(t*s>1.45)&(t*s<2.55)],axis=1)for s in [-1,1]]
            dip=np.minimum(*sides)-v
            for i,a in enumerate(r):
                sections.append([year,kind,b,a,raw[i],v[i],*np.array(sides)[:,i],dip[i],np.median(near[i,use])])
            tests=[(8.6,12.4),(19.,38.),(19.,48.),(43.,48.),(13.,18.),(48.,58.)]
            if back:tests=[(8.6,60.)]
            if kind=='от T68':tests=[(2.,7.),(8.,12.),(15.,34.),(41.,45.)]
            for a,a1 in tests:
                sl=(r>=a-.001)&(r<=a1+.001)
                mid=v[sl];d=dip[sl];physical=raw[sl]
                base0=dict(year=year,route=kind,a=a,b=a1)
                result.append(dict(**base0,med=np.median(mid),low=mid.min(),high=mid.max(),flank=np.median(d),best=d.max(),
                     local10=np.mean(d>=.10),both=longest((d>=.10)&(mid<=-.10)),
                     len10=longest(mid<=-.10),len05=longest(mid<=-.05),
                     real=physical.min(),crest=physical.max(),P95=np.quantile(near[sl][:,use],.95)))
                for width0 in (2.,5.,9.):
                    x=h[sl][:,abs(t)<=width0/2+1.e-6]
                    for dep in [.05,.10,.15,.25]:
                        lab,n=ndi.label(x<=-dep,np.ones((3,3),int))
                        span=max([(s[0].stop-s[0].start)*.2 for s in ndi.find_objects(lab)]+[0])
                        paths.append(dict(**base0,width=width0,threshold=dep,longest=span,reach=span>=(a1-a+.19),
                                          cross=longest(np.all(x>-dep,axis=1))))
    out('corridor-series.csv',sections,'year method heading position absolute lower left right delta med_near')
    out('corridor-ground.csv',result)
    out('corridor-join.csv',paths)
def ancient():
    stats=[];allz=[]
    f=pieces('S',2021)
    f['h']=f['g']+f['trend']
    for d in dates[:7]+[dates[-2]]:
        z=bare(clusters[0],d)
        p=xy['F'];t=318.
        x=(z[:,:2]-p)@unit(t);y=(z[:,:2]-p)@unit(t+90)
        j=(x>-.5)&(x<61)&(abs(y)<8)
        x,y,a=x[j],y[j],z[j]
        b=a[:,2]-surface(f,a[:,:2],'trend')
        diff0=b-surface(f,a[:,:2],'g')
        m=(np.abs(y)>3)&(a[:,4]==2)&(abs(diff0)<.5)
        offset=np.median(diff0[m]) if m.sum()>=12 else 0
        b-=offset
        last=(a[:,3]==1)&(np.isfinite(b))
        for i in np.where(last&(abs(y)<3.)&(abs(b)<2.5))[0]:
            allz.append([d,x[i],y[i],*a[i,:3],a[i,4],a[i,5],b[i],diff0[i]-offset])
        for lo,hi in [(8.6,12.4),(13.,18.),(19.,38.),(38.,43.),(43.,48.),(19.,48.),(48.,58.)]:
            for width in [1.,2.,3.]:
                j=(x>=lo)&(x<hi)&(abs(y)<=width/2)&last
                k=j&(a[:,4]==2)
                for key,sel in [('земля',k),('последние ниже метра',j&(b<1.))]:
                    n=sel.sum();l=b[sel];rv=diff0[sel]-offset
                    stats.append(dict(series=d,start=lo,end=hi,width=width,subset=key,n=n,off=offset,low=np.sum(l<=-.10),
                      lower=np.sum(l<=-.20),minimum=l.min()if n else np.nan,median=np.median(l)if n else np.nan,
                      residual=np.median(rv)if n else np.nan))
    out('corridor-raw-points.csv',allz,'series along across E N elev class source relative residual')
    out('corridor-raw.csv',stats)
if __name__=='__main__':samples();ancient()
