"""Есть ли между обращёнными сторонами непрерывная борозда? Пробы также со сдвигами того же отрезка."""
from links import *
from scipy.spatial import cKDTree
path=next(g for a,g in ods if a['etak_id']==5107095)
obs=basepts
def strips(m,p,ang):
    normals=unit(ang+90)
    t=np.arange(-15,16)*.2
    pts=p[:,None,:]+normals*t[None,:,None]
    h=surface(m,pts)
    v=surface(m,pts,'near')
    c=np.median(h[:,abs(t)<=.5],axis=1)
    l=np.median(h[:,t<=-1.6],axis=1);r=np.median(h[:,t>=1.6],axis=1)
    return c,l,r,v.max(1)
def maximum(u):
    r=np.flatnonzero(np.diff(np.r_[0,u,0]))
    return .2*np.diff(r.reshape(-1,2),axis=1).max(initial=0)
def measure_line(f,p,ang,k,l,cutoff,stop,year,shift,label):
    c,left,right,missing=strips(f,p,ang)
    sep=shapely.distance(shapely.points(p),path)
    dist=cKDTree(obs).query(p)[0]
    axis=(np.arange(len(c))*.2)
    raw=(axis>=cutoff)&(axis<=stop-cutoff)
    mask=raw&(dist>=6)&(missing<.8)
    above=np.minimum(left,right)-c
    med=(left+right)*.5-c
    a=dict(N=k,L=l,model=label,year=year,start=cutoff,shift=shift,
        inner_m=raw.sum()*.2,valid_m=mask.sum()*.2,median_m=np.median(med[mask])if mask.any()else np.nan,
        low_m=np.median(above[mask])if mask.any()else np.nan,
        support90=np.quantile(missing[raw],.9)if raw.any()else np.nan)
    for t in [.05,.10,.15]:
        key=str(round(100*t));test=above>=t
        a['long'+key]=maximum(mask&test)
        a['both'+key]=np.mean(test[mask])if mask.any()else np.nan
        a['average'+key]=np.mean(med[mask]>=t)if mask.any()else np.nan
        off=mask&(sep>=2)
        a['no_road'+key]=np.mean(test[off])if off.any()else np.nan
    return a,np.c_[axis,c,left,right,missing,sep,raw,mask,p]
def run():
    rows=[];details=[];nets=roadsets()
    for year in years:
        f=smooth(area('N',year))
        for i,j in itertools.product(range(9),repeat=2):
            k,l=N[i],L[j]
            length=d[i,j];u=unit(b[i,j]);v=unit(b[i,j]+90)
            steps=np.arange(0,length,.2)
            for shift in [-8.,-4.,0.,4.,8.]:
                p=xy[k]+u*steps[:,None]+shift*v
                a,q=measure_line(f,p,b[i,j],k,l,8,length,year,shift,'центры')
                rows.append(a)
                if (i,j)==(2,1) and not shift:
                    details.extend([[k,l,year,'центры',*r]for r in q])
                    for r0 in [6.,7.,9.]:
                        rows.append(measure_line(f,p,b[i,j],k,l,r0,length,year,0.,'центры')[0])
        for k,l in [('N3','L2'),('L2','N3')]:
            for typ in variants:
                direction=headings([k],year,typ)[0]
                z,rd,p=trace(xy[k],direction,nets['ETAK'],36)
                if rd!='5107095':continue
                step0=np.arange(0,z,.2)
                for shift in [-4.,0.,4.]:
                    p=xy[k]+unit(direction)*step0[:,None]+shift*unit(direction+90)
                    a,q=measure_line(f,p,direction,k,l,8,z+8,year,shift,typ)
                    rows.append(a)
                    if not shift:details.extend([[k,l,year,typ,*r]for r in q])
    out('corridors.csv',rows)
    out('N3-L2.csv',details,'start end year method along_m z_m left_m right_m gap_m to_trail_m within kept E N')
if __name__=='__main__':run()
