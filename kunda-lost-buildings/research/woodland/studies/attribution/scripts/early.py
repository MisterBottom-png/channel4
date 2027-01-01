"""Насколько рано можно узнать впадину независимо от года поздней модели. Раздельно две серии 2012 года."""
from ground import *
from scipy.spatial.distance import pdist
from itertools import product
early=dates[:7]+[dates[8],dates[10],dates[11]]
def cmp(local,g,depth):
    b,s,n=plane(local[:,:3],9,15,dense=False)
    if n<9:return {}
    z=residual(local,b)
    # Центр и обе стороны подошвы. Предварительно фиксированная ширина 1,5 м вокруг связного контура.
    x,y=local[:,:2].T
    fit=along(g,x,y)
    class2=local[:,3]==2
    inuse=np.isfinite(fit)
    mask=inuse&(fit<=-min(.40,.62*depth))
    nz=int(mask.sum())
    low=z<=-max(.36,2*s)
    deep=low&mask
    hits=int(deep.sum())
    nc2=int((deep&class2).sum())
    # Пространственно различные пятна, чтобы несколько возвратов в одну точку не создали уверенность.
    coords=local[deep,:2]
    distinct=len(np.unique(np.round(coords/.85),axis=0))if hits else 0
    span=float(pdist(coords).max()) if 1<hits<400 else (np.max(np.ptp(coords,axis=0)) if hits>1 else 0.)
    median=float(np.median(z[mask]-fit[mask])) if nz else np.nan
    lowest=float(np.min(z[mask])) if nz else np.nan
    r=np.corrcoef(z[inuse],fit[inuse])[0,1] if inuse.sum()>5 and np.std(fit[inuse])>.008 else np.nan
    effect=float(np.mean(abs(z[inuse])-abs(z[inuse]-fit[inuse]))) if inuse.sum() else np.nan
    well_sampled=distinct>=3 and span>=1.8 and n>=30
    yes=bool(well_sampled and hits>=4 and hits>=.60*nz and r>.52 and effect>0.045 and s<=.28)
    maybe=bool(hits>=2 and span>=.6 and hits>=.4*nz and s<.30)
    return dict(ring=n,sigma=s,inner=nz,match=hits,class2=nc2,cells=distinct,span=span,med_dz=median,min_dz=lowest,
                corr=r,gain=effect,pass1=int(yes),also2=int(yes and nc2>=2),hint=int(maybe),b0=b[2],east=b[0],north=b[1])
def template(k):
    z=(getgrid(k,2019)['g']+getgrid(k,2021)['g'])*.5
    dep=-np.quantile(z[domain(z)],.05)
    support=ndi.distance_transform_edt(~domain(z))*.1<1.5
    z[~support]=np.nan
    return z,dep
def run():
    rows=[];controls=[];fine=[];height=[]
    exemplars={k:template(k)for k in ids}
    for st in early:
        for s in clusters:
            a=cloud(s,st)
            sel=np.isin(a['c'],[2,8])
            p=np.column_stack((points(a),a['c'][sel],a['p'][sel],a['t'][sel]))
            tr=cKDTree(p[:,:2])
            for k in ids:
                if sheet(k)!=s:continue
                g,dep=exemplars[k]
                def at(pos):
                    ls=p[tr.query_ball_point(pos,15.1)].copy()
                    ls[:,:2]-=pos
                    return ls
                center=allpoints[k]
                loc=at(center)
                r=cmp(loc,g,dep)
                common=dict(id=k,series=st)
                if not r:
                    rows.append(dict(common,ring=plane(loc[:,:3],9,15,False)[2],pass1=0,also2=0,hint=0))
                    continue
                rows.append(dict(common,**r))
                if st[:4]in ('2009','2012','2013','2014'):
                    z=loc[:,2]-loc[:,0]*r['east']-loc[:,1]*r['north']-r['b0']
                    expected=along(g,*loc[:,:2].T)
                    for i in np.flatnonzero(expected<=-.35):
                        fine.append([k,st,*loc[i,:3],int(loc[i,3]),int(loc[i,4]),loc[i,5],z[i],expected[i]])
                if k=='A' and st[:4] in ['2009','2012','2013','2014','2018','2022']:
                    for i in np.flatnonzero(np.hypot(*loc[:,:2].T)<3):
                        height.append([k,st,*loc[i,:3],int(loc[i,3]),int(loc[i,4]),loc[i,5],z[i] if st[:4] in ('2009','2012','2013','2014')else loc[i,2]-np.r_[loc[i,:2],1]@np.array([r['east'],r['north'],r['b0']])])
                if st[:4] not in ('2009','2012','2013','2014','2018')or k not in names:continue
                # Те же форма, угол и правило, со сдвигами в 24 направлениях на трёх радиусах.
                # Не удаляем другие ямы и дороги. Убираем край самого файла и резкий излом поверхности.
                controls0=[]
                for radius,azimuth in product((19,35,52),range(0,360,15)):
                    pos=center+radius*unit(azimuth)
                    if not 640016 < pos[0] < 640984 or not int(s[:3])*1000+6000016 < pos[1] < int(s[:3])*1000+6000984 or np.any(abs(pos-[a['x0'],a['y0']])>[223,209]):continue
                    other=cmp(at(pos),g,dep)
                    if not other or other['ring']<25 or other['sigma']>.28:continue
                    controls0.append(other)
                controls.append(dict(common,eligible=len(controls0),
                        passed=sum(z['pass1']for z in controls0),also2=sum(z['also2']for z in controls0),hints=sum(z['hint']for z in controls0),
                        gain95=np.nanpercentile([z['gain']for z in controls0],95)if controls0 else np.nan))
        print(st,'признаны',sum(r['pass1'] for r in rows if r['series']==st and r['id']in names),flush=True)
    out('episodes.csv',rows)
    out('episode-controls.csv',controls)
    out('early-points.csv',fine,'id episode dx dy z cls swath time residual reference',3)
    out('change-a.csv',height,'id episode dx dy z cls swath time residual',3)
    spans=[]
    for k in ids:
        obs={r['series']:r for r in rows if r['id']==k}
        def first(x):
            return next((st for st in early if obs[st][x] and st[:4]<'2019'),'2019_madal')
        stringent=[st for st in early if obs[st]['pass1']]
        spans.append(dict(id=k,first_hint=first('hint'),first=first('pass1'),also2=first('also2'),second=sorted(stringent+['2019_madal','2021_madal'],key=dates.index)[1],
                          **{st:'+'if obs[st]['pass1']else '?'if obs[st]['hint']else 'x' if obs[st]['ring']<9 else '.' for st in early}))
    out('first.csv',spans)
    for st in early:
        sub=[r for r in controls if r['series']==st]
        if sub:print(st,'из',sum(d['eligible']for d in sub),'полных совпадений',sum(d['passed']for d in sub))
if __name__=='__main__':run()
