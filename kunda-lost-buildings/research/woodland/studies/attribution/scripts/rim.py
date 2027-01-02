"""Понижение на отвале. Абсолютный порог и относительная выемка внутри вала считаются раздельно.
Центр, контуры, наклон, высоты и интерполяция получены заново из классa грунта.
"""
from ground import *
from scipy.signal import find_peaks
fullids=N+L+S+fix
orig={(v['id'],int(v['year'])):int(float(v['low_deg']))for v in dt('baseline')if v['id']!='G'}
best={k:float(a['road_deg'])for k in fullids for a in dt('index75')if a['id']==k}
def centres(g):
    m=domain(g);d=-np.percentile(g[m],5);deep=domain(g,max(.10,d-.20),m)
    return [np.zeros(2)]+[np.array([np.mean(X[r]),np.mean(Y[r])])for r in (m,deep)]
def pos(angle,c,x,y):
    se,cn=unit(angle)
    return c[0]+x*se+y*cn,c[1]+x*cn-y*se
theta=np.arange(360)
ux=np.arange(101)*.1
def peaks(g,c,sig=1.5):
    q=along(g,*pos(theta[:,None],c,ux[None,:],0.))
    return ndi.gaussian_filter1d(q,sig,axis=0,mode='wrap')
def ring(z,b,c,sg):
    return [peaks(t,c,sg) for t in (z-b[-1],field(z,b))]
def repeat():
    tables=[];stats=[]
    for k in fullids:
        for y in years:
            f=getgrid(k,y);b=f['b'];origins=centres(f['g'])
            for sm in [.08,.15,.3]:
                z=ndi.gaussian_filter(f['z'],sm/step)
                for ix,c in enumerate(origins):
                    for ig,st in enumerate(ring(z,b,c,1.5)):
                        for rad0 in (7.,8.5,10.):
                            p=st[:,:int(rad0*10)+1].max(1);j=p.argmin()
                            iv=np.where(diff(theta,j)>=70,p,np.inf).argmin()
                            hit=st[j,:int(rad0*10)+1].argmax()
                            tables.append([k,y,ix,sm,rad0,ig,j,p[j],np.median(p),iv,p[iv]-p[j],hit*.1,int(hit==int(rad0*10)),diff(j,best[k])])
            for ig in [0,1]:
                a=np.array([r[6:]for r in tables if r[0]==k and r[1]==y and r[5]==ig])
                ang=a[:,0];primary=int(ang[16])
                assert len(ang)==27
                old=orig.get((k,y),primary);vec=unit(ang).mean(1)
                stats.append([k,y,ig,old,primary,diff(old,primary),round(float(az(*vec)),2),np.linalg.norm(vec),
                np.sum(diff(ang,primary)<=30),np.sum(diff(ang,old)<=30),np.sum(diff(ang,180)<=45),
                np.sum(diff(ang,best[k])<=45),*np.quantile(a[:,4],[.10,.50,.90]),int(a[:,6].sum())])
    out('rim-variants.csv',tables,'id year centre smooth radius slope_removed az peak median rival gap70 peak_radius boundary delta_road')
    out('rim-stability.csv',stats,'id year slope_removed old_or_base base delta_old mean_angle vec_length within30 within30old south90 road90 gap_p10 gap_med gap_p90 edge_n')
# Для каждого направления взять худшие из параллельных дорожек в полосе,
# измерить поперечный просвет и изменение продольной высоты на пути к дну.
ang2=np.arange(0,360,2)
u=np.arange(0,116)*.1
cross=np.arange(-15,16)*.1
def curve(z,b,c,angles):
    e,n=pos(np.array(angles)[:,None,None],c,u[None,:,None],cross[None,None,:])
    a=along(z,e,n)
    # Избегаем измерять ненаблюдаемую полосу. Центр смещён от 0 не более чем на 2 м у основных объектов.
    if not np.all(np.isfinite(a[:,:102])):raise ValueError((c,np.isfinite(a[:,:102]).mean()))
    return a,a-e*b[0]-n*b[1]-b[2]
def optimize(z,b,c,angles=ang2):
    a,g=curve(z,b,c,angles);raw=a-b[2]
    op=[]
    for w in (0,10,20,24,30):
        sl=slice(15-w//2,16+w//2)
        # 90-й процентиль по ширине в КАЖДОМ сечении, по длине максимум до 8,5 м
        pg=np.quantile(g[:,:86,sl],.9,axis=2).max(1)
        pr=np.quantile(raw[:,:86,sl],.9,axis=2).max(1)
        med=np.median(a[:,:86,sl],axis=2)
        gr2=(med[:,20:]-med[:,:-20]).max(1)/2.
        ge=(a[:,20:86,sl]-a[:,:66,sl]).max((1,2))/2.
        op.append([w/10,pg,pr,gr2,ge])
    return op
def choose(q,o):
    x=orig.get(o,0)
    return {nm:(int(ang2[v.argmin()]),v.min(),np.median(v),v[(diff(ang2,x)).argmin()])for nm,v in zip(['отн','абс','уклон','края'],q)}
# Ширину оцениваем как ширину пучка параллельных траекторий, включающего ось.
# Это тест ПРОХОДА, не ширина утраты бруствера в единственном сечении.
def width(x,th,middle):
    if x[middle]>th:return 0.,False
    lo=middle;hi=middle
    while lo>0 and x[lo-1]<=th:lo-=1
    while hi+1<len(x) and x[hi+1]<=th:hi+=1
    return (hi-lo+1)*.1,(lo==0 or hi==len(x)-1)
# Сравнение пологого выхода с поперечными гребнями и двумя флангами за валом
def detail(z,b,c,angle,w,dist):
    r=np.arange(0.,11.51,.1)[:,None];t=np.arange(-35,36)*.1
    e,n=pos(angle,c,r,t[None,:]);a=along(z,e,n)
    g=a-e*b[0]-n*b[1]-b[2]
    j=35;sub=np.abs(t)<w/2+.001
    low=g[:86].max(0)
    # Медианная высота центральной полосы, истинные высоты. Фон посчитан отдельно.
    ma=np.median(a[:,sub],axis=1);mg=np.median(g[:,sub],axis=1)
    peak=mg[:86].argmax();ip=ma[:86].argmax()
    # Оба плеча должны быть высокими, чтобы получился разрыв, а не спад местности с одной стороны.
    flanks=[(t>=1.5)&(t<=2.5),(t<=-1.5)&(t>=-2.5)]
    pp=[np.median(low[sel]) for sel in flanks]
    flank=[np.median(g[:,s],axis=1) for s in flanks]
    ahead=np.arange(86,len(r));ext=np.minimum(*flank)-mg
    ix=np.where((mg>-.2)&(r[:,0]>=.5))[0];end=ix[0] if ix.size else 85
    deep=mg[:max(5,end+1)].min()
    at=np.where((mg[:end+1]<=deep+.15))[0]
    start=at[-1] if at.size else 0
    # Для скачков используем среднюю крутизну на 0,4 м и на 1 и 2 м.
    rr=ma[:86].copy()
    runs=np.interp(np.arange(86),[0,85],[0,8.5])
    grad=(rr[4:]-rr[:-4])/.4
    ids0=find_peaks(grad,distance=5,prominence=.20,height=.30)[0]+2
    exact=along(dist,e[:,j],n[:,j])
    data={'angle':angle,'span':w,'r85':peak*.1,'g85':mg[peak],'dz85':ma[ip]-ma[:max(5,end)].min(),
          'along_shoulder_low':min(pp),'contrast':min(pp)-low[j],
          'contrast_cross':min(z[peak]for z in flank)-mg[peak],
          'w00':width(low,0,j)[0],'w10':width(low,.10,j)[0],'w20':width(low,.20,j)[0],
          'w15relative':width(low,low[j]+.15,j)[0],'w15bound':int(width(low,low[j]+.15,j)[1]),
          'w15flanks':width(low,min(pp)-.15,j)[0],
          'exit_start':start*.1,'exit_end':end*.1,'run':(end-start)*.1,
          'ramp_grade':(ma[end]-ma[start])/((end-start)*.1)if end>start else np.nan,
          'max04':grad.max(),'max10':(rr[10:]-rr[:-10]).max(),'max20':(rr[20:]-rr[:-20]).max()/2,
          'cross_max':np.max(abs(a[:86,sub][:,-1]-a[:86,sub][:,0]))/w,
          'after_med':np.median(mg[ahead]),'after_flanks':np.median(ext[ahead]),
          'after_half':np.mean((mg[ahead]<-.1)&(ext[ahead]>.10)),'p95_near':np.quantile(exact,.95),
          'jumps':len(ids0),'r_jumps':' '.join(str(round(t*.1,1))for t in ids0)}
    return data,np.c_[r,ma,mg,a[:,sub][:,0],a[:,sub][:,-1],*flank,exact]
def run():
    opt=[];det=[];profiles=[]
    for k in fullids:
        for y in years:
            f=getgrid(k,y);b=f['b'];c=centres(f['g'])[2];z=ndi.gaussian_filter(f['z'],1.5)
            res=optimize(z,b,c)
            ax={}
            for w,*vals in res:
                for v,(j,m,h,t) in choose(vals,(k,y)).items():
                    opt.append([k,y,w,v,j,m,h,t if (k,y)in orig else np.nan])
                    ax[w,v]=j
            old=orig.get((k,y),ax[1.,'отн'])
            targets=[('луч',old,1.),('полоса',ax[1.,'отн'],1.),('подъём',ax[1.,'уклон'],1.),
                     ('техника',ax[2.4,'отн'],2.4),('дорога',best[k],1.)]
            if k in ['L2','N2']:targets.extend([('второй',(old+180)%360,1.),('ветвь_20',20,1.),('ветвь_200',200,1.)])
            for lab,ray,w in targets:
                row,pr=detail(z,b,c,ray,w,f['dist'])
                det.append(dict(id=k,year=y,path=lab,**row))
                if (lab in ['полоса','техника']or (k in ['N2','L2','N3','N7','F']and lab=='луч')):
                    profiles.extend([[k,y,lab,*pt]for pt in pr[::2]])
    out('rim-strip.csv',opt,'id year width_m criterion angle best median old_angle_value')
    out('rim-detail.csv',det)
    out('rim-strip-profiles.csv',profiles,'id year path r_m z g left_z right_z flank1_g flank2_g centre_near_m')
if __name__=='__main__':repeat();run()
