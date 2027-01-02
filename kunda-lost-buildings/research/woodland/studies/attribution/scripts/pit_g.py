"""Проверка у G, где имеет значение форма половин выемки.
Основное окно X на восток, Y на север. Продольная s на восток под азимутом 92,5°,
поперечная r к югу. Опора — опубликованный центр, без перемещения на глубокую точку.
"""
from ground import *
from shapely import contains_xy
from shapely.geometry import LineString
v=unit(92.5);n=unit(182.5)
s=v[0]*X+v[1]*Y;r=n[0]*X+n[1]*Y
def get(z,d,h=0):
    if not np.ndim(d) and not np.ndim(h):return get(z,np.array([d]),h).item()
    return along(z,d*v[0]+h*n[0],d*v[1]+h*n[1])
def idw(a,loc,tree=None):
    if tree is None:tree=cKDTree(a[:,:2])
    dist,ix=tree.query(loc.reshape(-1,2),k=8)
    w=1/(.045**2+dist**2)
    est=np.sum(w*a[ix,2],axis=1)/np.sum(w,axis=1)
    return est.reshape(loc.shape[:-1]),dist[:,0].reshape(loc.shape[:-1])
def outlet(z,axis0,y,method,rows,diag=2):
    # Минимальное зеркало воды, при котором центр связан с краем окна.
    # Фильтрация песком, подземная труба и водоупор этим не моделируются.
    c=len(z)//2; lo=z[c,c];hi=z.max()+.1
    kernel=ndi.generate_binary_structure(2,diag)
    def getmask(h):
        lab,_=ndi.label(z<=h,kernel);return lab==lab[c,c]
    for _ in range(34):
        h=(lo+hi)/2;b=getmask(h)
        if b[[0,-1],:].any()or b[:,[0,-1]].any():hi=h
        else:lo=h
    area=(axis0[1]-axis0[0])**2
    b=getmask(lo);t=getmask(hi)
    y0,x0=np.where(t&(z>lo)&ndi.binary_dilation(b,kernel))
    if not len(x0):raise RuntimeError('не найден порог')
    rows.append([y,method,diag,axis0[-1],lo,lo-z[c,c],lo-z[b].min(),b.sum()*area,
                 (lo-z[b]).sum()*area,axis0[x0[0]],axis0[y0[0]]])
def cross(f,y,defs,stats0,sections):
    z0=f['z'];d=f['dist']
    for ix,sm,off in [(0,.15,0),(1,.15,0),(2,.15,0),(0,.08,0),(0,.26,0),(0,.15,.1),(0,.15,-.1)]:
        key=[y,ix,sm,off]
        b=f['planes'][ix]
        g=ndi.gaussian_filter(field(z0,b),sm/step)-off
        raw=ndi.gaussian_filter(z0,sm/step)
        full=domain(g);deep=full&(g<-1.35)
        # Вклад каждого торца в профиль. Уклон берётся от неизменной высоты, без вычитания уклона местности.
        p=np.arange(-130,131)*.1
        for sign in (-1,1):
            # Срез через ось и усреднение на ширине шасси/человека
            for w in [0,1.8,2.5,3.0]:
                h=np.linspace(-w/2,w/2,int(w*10)+1)[:,None]
                ax=np.arange(0,131)*.1*sign
                u=get(raw,ax,h);avg=np.median(u,axis=0)
                cov=get(d,ax,h)
                edge=get(g,ax,h)
                grd=np.median(edge,axis=0)
                # Участок глубже 0.30 м до его первого окончания.
                i=next((k for k,t in enumerate(grd)if k>=15 and t>-.30),len(ax)-1)
                j=next((k for k,t in enumerate(grd)if k>=15 and t>-1.30),len(ax)-1)
                rr=avg[20:111]  # 2–11 м в сторону торца, не учитывать малое углубление в центре как крутизну въезда
                stats0.append([*key,sign,w,abs(ax[i]),abs(ax[j]),a:=abs(ax[i]-ax[j]),
                   (avg[i]-avg[j])/a if a else np.nan,avg[i]-avg[j],
                   (rr[10:]-rr[:-10]).max(),(rr[20:]-rr[:-20]).max()/2,(rr[30:]-rr[:-30]).max()/3,
                   grd[80:].max(),np.quantile(cov,.95),np.ptp(u,axis=0)[20:100].max()])
        ring=ndi.distance_transform_edt(~full)*step
        bank=(ring>0)&(ring<=3)&(rad<14)
        regs=[s<-7.5,s>6.5,(s>=-7.5)&(s<=6.5)&(r<0),(s>=-7.5)&(s<=6.5)&(r>=0)]
        vals=[np.maximum(g[bank&t],0).sum()*.01 for t in regs]
        a0=np.maximum(-g[full],0).sum()*.01
        # Площадь в почвенных контурах. Точность границы не следует из числа десятичных знаков.
        li=next(poly for row,poly in soil()if row['row_in_clip']==71)
        hits=contains_xy(li,xy['G'][0]+X[full],xy['G'][1]+Y[full])
        ds=[contains_xy(li,xy['G'][0]+X[full]+dx,xy['G'][1]+Y[full]+dy).mean()for dx,dy in (unit(np.arange(0,360,45))*5).T]
        # Два малых поперечника проверяют, расширяется ли выемка ко входу
        hh=np.arange(-68,69)*.1
        for x in np.arange(-12,12.25,.25):
            a=get(g,x,hh);z=get(raw,x,hh)
            widths=[np.sum(a<-t)*.1 for t in (.20,.5,.9,1.35,1.55)]
            sections.append([*key,x,z[68],a[68],a.min(),hh[a.argmin()],np.maximum(-a,0).sum()*.1,
               *widths,a[hh<-2.5].max(),a[hh>2.5].max(),(np.percentile(z[np.abs(hh)<=1],90)-np.percentile(z[np.abs(hh)<=1],10))])
        defs.append([*key,a0,*vals,sum(vals),sum(vals)/a0,hits.mean(),min(ds),max(ds),deep.sum()*.01,
          get(g,2.),get(g,0.),get(g,3.5),float(g.min()),np.quantile(d[full],.95)])
def panorama(a,y,hydro,profiles,vols):
    # В том числе дальше западного торца, по соседнему полю, до исторической дороги.
    pitch=.25;d0=np.arange(-50,50.01,pitch);e0,n0=np.meshgrid(d0,d0)
    tree=cKDTree(a[:,:2])
    z,dist=idw(a,np.dstack([e0,n0]),tree)
    for smooth in (0,.25,.5):
        h=ndi.gaussian_filter(z,smooth/pitch)
        outlet(h,d0,y,'окно100_сгл'+str(smooth),hydro)
        if smooth==.25:
            outlet(h,d0,y,'окно100_сгл'+str(smooth),hydro,1)
    # Выход на дорогу не тождествен наличию связанной колеи. Ось продлена в обе стороны.
    path0=next(line for row,line in roads()if row['etak_id']==5103576)
    for x in np.arange(-46,46.01,.5):
        h=np.arange(-3,3.01,.25)
        a0=x*v+h[:,None]*n
        zs,dd=idw(a,a0,tree)
        profiles.append([y,x,zs[12],np.median(zs[8:17]),np.ptp(zs[8:17]),dd.max(),path0.distance(Point(xy['G']+v*x))])
    # Альтернативные местные фоны, без принуждения к нулевому балансу отвала
    sig=ndi.gaussian_filter(z,.75)
    for r1,r2 in [(9,15),(11,17),(14,22),(17,25),(20,30)]:
        b,unc,m=plane(a,r1,r2)
        f=sig-e0*b[0]-n0*b[1]-b[2]
        sl=e0*v[0]+n0*v[1];rr=e0*n[0]+n0*n[1]
        for extra in [0,2,4,6]:
            sub=(sl>=-12-extra)&(sl<=11+extra)&(abs(rr)<=5.5+extra)
            q=f[sub]
            lo=np.sum(np.maximum(-q,0))*pitch**2;hi=np.sum(np.maximum(q,0))*pitch**2
            vols.append([y,r1,r2,unc,m,*b,extra,sub.sum()*pitch**2,lo,hi,lo-hi,(lo-hi)/(sub.sum()*pitch**2)])
def runall():
    dd=[];ss=[];cc=[];hh=[];pp=[];qq=[];core=[]
    for y in years:
        q=getgrid('G',y);cross(q,y,dd,ss,cc)
        a=points(cloud('597640',str(y)+'_madal'),(2,))-np.r_[xy['G'],0.]
        a=a[np.max(np.abs(a[:,:2]),axis=1)<54]
        for x0 in [0.,1.,2.,3.,5.,-2.]:
            sub=a[np.hypot(*((a[:,:2]-v*x0).T))<.38]
            core.append([y,x0,len(sub),np.min(sub[:,2]),np.median(sub[:,2]),np.max(sub[:,2])])
        for h in (.08,.15,.26):
            outlet(ndi.gaussian_filter(q['z'],h/step),axis,y,'окно29_сгл'+str(h),hh)
        panorama(a,y,hh,pp,qq)
    out('G-material.csv',dd,'year plane smooth_m offset_m cut_m3 west_m3 east_m3 north_m3 south_m3 bank_m3 bank_ratio LI_fraction LI_fraction_min5 LI_fraction_max5 area135_m2 g2 g0 g35 min_m p95_m')
    out('G-end.csv',ss,'year plane smooth_m offset_m side width_m x30 x130 run_m mean_grade dz peak1 peak2 peak3 rise p95_m max_cross_range_m')
    out('G-widths.csv',cc,'year plane smooth_m offset_m x z g min_g y_min section_m2 W20 W50 W90 W135 W155 Nmax Smax spread2m')
    out('G-spill.csv',hh,'year method neighbours half_m spill_z depth_centre depth_max area_m2 volume_m3 E_relative N_relative')
    out('G-road.csv',pp,'year x z med2m spread2m max_near_m gravel_road_m')
    out('G-balance.csv',qq,'year inner outer scatter n bE bN b0 margin area_m2 below_m3 above_m3 net_m3 critical_plane_m')
    out('G-core.csv',core,'year x n zmin zmed zmax')
if __name__=='__main__':runall()
