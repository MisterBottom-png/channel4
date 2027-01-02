"""Проверка длинных впадин по печатному слою красных линий на карте 6 и по дорогам Кунда."""
from linked_relief import *
import fitz
def cropped(k,y):
    fp=C/f'series3-{k}-{y}.npz'
    with np.load(fp)as a:
        return {k:v[48:-48,48:-48]for k,v in a.items()}
def centers(k):
    if k=='N':return {j:xy[j]for j in N+L}
    if k=='Ю':return {j:xy[j]for j in S+['G']}
    if k=='42':
        return {t['id']:xyz(t,'easting_m','northing_m')for t in read(D/'rh24-43/comparison/spacing.csv') if t['group']=='Koverhar42'}
    if k.startswith('S'):
        return {r['site']:xyz(r,'E','N')for r in read(I/'data/fikores.csv')if r['group']=='Skogby' and np.max(np.abs(xyz(r,'E','N')-locations[k]))<=wr}
    return {}
@lru_cache(maxsize=1)
def source():
    pdf=fitz.open(W/'land/fi116466.pdf')
    fm=pdf.extract_image(pdf[102].get_images()[0][0])
    im=cv.imdecode(np.frombuffer(fm['image'],np.uint8),cv.IMREAD_COLOR)[:,:,::-1]
    assert im.shape[:2]==(2480,1754)
    r,g,b=im.transpose(2,0,1)
    red=((r>146)&(g<87)&(b<96)).astype('B')
    n,lab,sta,cent=cv.connectedComponentsWithStats(red,connectivity=8)
    valid=np.flatnonzero((sta[:,4]>95)&(sta[:,:2].max(1)>0)&(sta[:,2:4].max(1)>31))
    return im,np.isin(lab,valid)
def map6(k):
    im,m=source()
    x,y=locations[k]
    u,v=np.meshgrid(841+(c0+x-287500)*(738/500),1049-(c0+y-6645000)*(738/500))
    assert u.min()>85 and u.max()<1640 and v.min()>301 and v.max()<1965
    a,b=u.astype('f'),v.astype('f')
    support=cv.remap(m.astype('B'),a,b,cv.INTER_NEAREST)>0
    return cv.remap(im,a,b,cv.INTER_LINEAR),support
def longmask(k,t,limit,all=False,away=0):
    m=(t['g']<=-limit)&((t['bank']>=limit)|all)
    dm=roaddist(k) if k in ('N','Ю')else None
    if away:m&=dm>away
    return components(m,-t['g'],locations[k],dm)
def check():
    roll=[];cols=[];prop=[];road=[];nights=[]
    for k in locations:
        for y in (years if k in ('N','Ю')else [2011]):
            z=cropped(k,y)
            nights.append([k,y,*np.percentile(z['near'],[50,90,95,99,100]),np.mean(z['near']>1.5)])
            dm=roaddist(k) if k in ('N','Ю')else None
            for lim in [.10,.15,.20,.25,.30,.40]:
                a,lab=longmask(k,z,lim)
                for th in [12,16,20,25,30,50]:
                    q=[r for r in a if r['span']>=th]
                    m=np.isin(lab,[r['pix']for r in q])
                    if k in ('10','14','15','42'):
                        im,line=map6(k)
                        d0=ndi.distance_transform_edt(~line)*.5
                        def match(mask,ref,radii=(0,2,4,6,10)):
                            d=ndi.distance_transform_edt(~mask)*.5 if mask.any()else np.full(mask.shape,1.e6)
                            return [np.mean(d[ref]<=s)for s in radii]
                        # Сохраняем структуру линий при поворотах и переносах. Только внутренний круг,
                        # кромка исключена для сравнения с переносами до 40 м. Ложное совпадение возможно.
                        ii,jj=line.nonzero()
                        iq=(c0[ii]**2+c0[jj]**2)<94**2
                        ds0=ndi.distance_transform_edt(~m)*.5 if m.any()else np.full(m.shape,1.e6)
                        props=[]
                        if iq.any():
                            ys=c0[ii[iq]];xs=c0[jj[iq]]
                            for dy,dx,ang in [(0,0,0)]+[(s*np.cos(b),s*np.sin(b),v)for b in np.arange(0,2*np.pi,np.pi/8) for s,v in product((20,30,40),(0,np.pi/2,np.pi,1.5*np.pi))]:
                                jy=np.rint((ys*np.cos(ang)+xs*np.sin(ang)+wr+dy)*2).astype(int)
                                jx=np.rint((xs*np.cos(ang)-ys*np.sin(ang)+wr+dx)*2).astype(int)
                                props.append(np.mean(ds0[jy,jx]<=5))
                        rand=props[1:]if props else [np.nan]
                        roll.append([k,lim,th,line.sum()*.25,m.sum()*.25,*match(m,line),*(match(line,m) if m.any()else [np.nan]*5),iq.sum(),
                            props[0] if props else np.nan,np.median(rand),np.max(rand),sum(t>=props[0]for t in rand)if props else np.nan])
                    if th in (12,20,30):
                        for ident,p in centers(k).items():
                            if m.any():
                                ix,iy=(np.rint((p-locations[k]+wr)*2)).astype(int)
                                ii,jj=m.nonzero()
                                d=np.hypot(c0[jj]-(p[0]-locations[k][0]),c0[ii]-(p[1]-locations[k][1]))
                                best=d.argmin();v=lab[ii[best],jj[best]]
                                feat=next(t for t in q if t['pix']==v)
                                rd=dm[ii[best],jj[best]]if dm is not None else -1
                                dist,val=d[best],feat['span']
                            else:dist,val,rd=np.nan,0,-1
                            cols.append([k,y,lim,th,ident,*p,dist,val,rd])
                    if th==12 and dm is not None:
                        for f in q:
                            field=dm[lab==f['pix']]
                            road.append([k,y,lim,f['pix'],f['span'],f['area'],*np.percentile(field,[0,50,95,100]),*(np.mean(field<=h)for h in (5,7.5,10,15)),f['cx'],f['cy']])
                if dm is not None:
                    for wide in (0,5,7.5,10,12,15):
                        q,l=longmask(k,z,lim,away=wide)
                        for th in (12,16,20,25,30):
                            m=np.isin(l,[r['pix']for r in q if r['span']>=th])
                            g0={a:b for a,b in centers(k).items()}
                            ii,jj=m.nonzero()
                            r=cdist(np.array(list(g0.values()))-locations[k],np.c_[c0[jj],c0[ii]]).min(axis=1)if m.any()else np.full(len(g0),np.inf)
                            prop.append([k,y,lim,wide,th,np.mean(dm>wide)if wide else 1,q[0]['span']if q else 0,sum(t['span']>=th for t in q),m.sum()*.25,
                                r.min(),np.median(r),*[' '.join(np.array(list(g0))[r<=h])for h in [10,20,30]]])
    out('net-control.csv',roll,'site depth span map_area area in0 in2 in4 in6 in10 at0 at2 at4 at6 at10 ref_pixels share5_94 null_median null_max n_at_least')
    out('net-near.csv',cols,'site year depth span id E N dist max_length nearETAK')
    out('net-road.csv',road,'site year depth pix span area min median q95 max within5 within75 within10 within15 E N')
    out('net-without.csv',prop,'site year depth exclude span free longest n area min median within10 within20 within30')
    out('net-coverage.csv',nights,'site year median q90 q95 q99 max ratio15')
if __name__=='__main__':check()
