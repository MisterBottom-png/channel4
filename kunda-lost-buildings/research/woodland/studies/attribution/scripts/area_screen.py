"""Поиск без заданных центров. Два квадрата по 310 м и их внутренние части. Участки отбора задаются до разбора находок."""
from along_roads import *
from itertools import product
levels=[.16,.22,.28]
def lowpass(a,m=9):
    # Среднее на сетке 1 м и интерполяция обратно. Рабочие высоты в метрах.
    r=a[::5,::5].astype('f')
    s=ndi.gaussian_filter(r,m)
    return cv.remap(
        s,*np.meshgrid(np.arange(a.shape[1],dtype='f')/5,np.arange(a.shape[0],dtype='f')/5),cv.INTER_LINEAR,borderMode=cv.BORDER_REFLECT)
def heights(f):
    x=ndi.gaussian_filter(f['z'],.15/ds)
    trend=lowpass(x)
    for _ in range(2):trend=lowpass(trend+np.clip(x-trend,-.175,.175))
    return x-trend,trend
def pieces(site,y):
    fp=C/f'screen3-{site}{y}.npz'
    if fp.is_file():return dict(np.load(fp))
    f=area(site,y)
    g,trend=heights(f)
    np.savez(fp,g=g,trend=trend,e=f['e'],n=f['n'],nearest=f['near'])
    return dict(np.load(fp))
def select(f,layer,site,limit):
    x,y=f['e'],f['n']
    g=f['g']
    n,lab,sta,cent=cv.connectedComponentsWithStats((g<-limit).astype(np.uint8),connectivity=4)
    for num in np.flatnonzero(sta[:,4]>18):
        x1,y1,w,h,size=sta[num]
        if num==0 or size>4000 or max(w,h)>131:continue
        ix,iy=cent[num]
        p=np.array([x[0]+ix*ds,y[0]+iy*ds])
        if (abs(p-origin[site])>155).any():continue
        sl=np.s_[max(0,y1-18):y1+h+18,max(0,x1-18):x1+w+18]
        mask=lab[sl]==num; yy,xx=np.where(mask)
        c,(l,b),angle=cv.minAreaRect(np.c_[xx,yy].astype('f'))
        if l<b:l,b,angle=b,l,angle+90
        l=(l+1)*ds;b=(b+1)*ds;area0=size*ds**2
        if b<.6 or area0<.8:continue
        if l>22:continue
        dens=area0/(l*b)
        dist=ndi.distance_transform_edt(~mask)*ds
        valid=(dist>.2)&(dist<=3)
        z=g[sl]
        nu=(z[valid]>.15).sum()*ds**2
        v=np.maximum(z[valid],0).sum()*ds**2
        rise=np.quantile(z[valid],.97)
        lo=np.quantile(-z[mask],.95)
        sep=f['nearest'][sl][mask]
        nm=np.nonzero(valid)
        side=az(nm[1]-xx.mean(),nm[0]-yy.mean())
        aa=np.zeros(24)
        np.maximum.at(aa,np.floor(side/15).astype(int)%24,z[valid])
        edge=int(x1<18 or y1<18 or x1+w+18>len(x)or y1+h+18>len(y))
        yield dict(site=site,level=limit,year=layer,E=p[0],N=p[1],span=np.max(abs(p-origin[site])),area=area0,
                   length=l,width=b,ratio=l/b,axis=(90-angle)%180,fill=dens,depth=lo,max_depth=-z[mask].min(),
                   vol=(-z[mask]).sum()*ds**2,rim=rise,soil_up_m3=v,up_area=nu,
                   rim_share=(aa>.20).mean(),near95=np.quantile(sep,.95),edge=edge)
def match(aa,bb):
    a0=np.array([[r['E'],r['N']]for r in aa])
    b0=np.array([[r['E'],r['N']]for r in bb])
    d,j=cKDTree(b0).query(a0);i=cKDTree(a0).query(b0)[1]
    for k in np.flatnonzero((i[j]==np.arange(len(aa)))&(d<1.6)):
        a,b=aa[k],bb[j[k]]
        p=(a0[k]+b0[j[k]])*.5
        row1={name+'_19':r for name,r in a.items()if name not in ['site','level','year','E','N','span']}
        row2={name+'_21':r for name,r in b.items()if name not in ['site','level','year','E','N','span']}
        yield dict(site=a['site'],level=a['level'],E=p[0],N=p[1],span=max(a['span'],b['span']),
                   shift=d[k],**row1,**row2)
def run():
    rows=[];first=[]
    for site in 'NS':
        maps=[pieces(site,y)for y in years]
        for h in levels:
            comp=[list(select(m,y,site,h))for y,m in zip(years,maps)]
            matched=list(match(*comp))
            print(site,h,*map(len,comp),len(matched),flush=True)
            rows.extend(matched)
            for x in comp:first.extend(x)
    out(C/'before-labels.csv',first)
    out(C/'matched-blind.csv',rows)
if __name__=='__main__':run()
