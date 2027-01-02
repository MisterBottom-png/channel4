"""Когда появляются полосы около ям? Направление и длина волны выбираются только по съёмке 2019 г.
Амплитуда в той же фазе по сырым возвратам разных лет, с независимой местной плоскостью."""
from area_screen import *
from scipy.fft import fft2,fftfreq
known={r['row']:xyz(r,'E','N')for r in dt('area-key')}
known.update(allpoints)
focus=names+fix+['стр.433','стр.1024','стр.1036','стр.1037','стр.1043','стр.1020','стр.1049']
known['N3-L2']=xy['N3']+unit(208.241)*11
known['F-запад']=xy['F']+[-12,0];known['F-восток']=xy['F']+[14,0]
focus+=['N3-L2','F-запад','F-восток']
def targets(site):
    return [k for k in focus if (known[k][1]>=6598000)==(site=='N')]
def getmask(site,f):
    m=pieces(site,2019)
    # Отсечь сильные выступы, существующие выемки и лакуны.
    steep=abs(m['g'])>.27
    mask=(ndi.maximum_filter(steep,size=9)==0)&(m['nearest']<=.7)
    for k,c in known.items():
        if k in ['N3-L2','F-восток','F-запад']:continue
        if not (abs(c-origin[site])<220).all():continue
        delta=np.arange(-32,33)
        i=int(np.rint((c[0]-m['e'][0])/ds))+delta
        j=int(np.rint((c[1]-m['n'][0])/ds))+delta
        rad0=5.8 if k in names else 3.8
        j=j[(j>=0)&(j<len(m['n']))];i=i[(i>=0)&(i<len(m['e']))]
        mask[np.ix_(j,i)]&=(np.hypot(m['e'][i][None,:]-c[0],m['n'][j][:,None]-c[1])>=rad0)
    return mask
def weights(p,d):
    return np.maximum(0,(1.-np.sum((p/d)**2,axis=-1)))
def signal(f,m,c,d):
    dx=np.arange(-int(d/ds),int(d/ds)+1)
    i=int(np.rint((c[0]-f['e'][0])/ds))+dx
    j=int(np.rint((c[1]-f['n'][0])/ds))+dx
    i=i[(i>=0)&(i<len(f['e']))];j=j[(j>=0)&(j<len(f['n']))]
    x,y=np.meshgrid(f['e'][i]-c[0],f['n'][j]-c[1])
    ok=m[np.ix_(j,i)]
    wt=weights(np.stack([x,y],-1),d)*ok
    z=f['z'][np.ix_(j,i)]
    z=ndi.gaussian_filter(z,.75)-ndi.gaussian_filter(z,3.8)
    n=448
    peak=fft2((z-np.sum(z*wt)/wt.sum())*wt,s=[n,n])
    fr=fftfreq(n,ds)
    u,v=np.meshgrid(fr,fr)
    w=np.hypot(u,v)
    incl=(w>=1/3.6)&(w<=1/1.65)&(u>=0)
    power=abs(peak)*incl
    a,b=np.unravel_index(np.argmax(power),peak.shape)
    f0=np.array([u[a,b],v[a,b]])
    phase=np.angle(peak[a,b])-2*np.pi*(f0@[x[0,0],y[0,0]])
    return dict(fE=f0[0],fN=f0[1],phase=phase,wavelength=1./w[a,b],axis=(az(*f0)+90)%180,
                amplitude=2*power.max()/wt.sum(),sharp=power.max()/np.median(power[incl]),
                area=wt.sum()*ds**2)
def use_points(a,m,f):
    i=np.rint((a[:,0]-f['e'][0])/ds).astype(int);j=np.rint((a[:,1]-f['n'][0])/ds).astype(int)
    ok=(i>=0)&(j>=0)&(i<m.shape[1])&(j<m.shape[0])
    return a[ok][m[j[ok],i[ok]]]
def measure(p,c,r,d):
    unit0=np.array([r['fE'],r['fN']])
    x,y=((p[:,:2]-c)/d).T
    wt=weights(p[:,:2]-c,d)
    u=(p[:,:2]-c)@unit0*2*np.pi+r['phase']
    if (wt>.0).sum()<40:return dict(n=len(p))
    wt=wt**.5
    h=np.c_[np.ones(len(x)),x,y,x*x,y*y,x*y,np.cos(u),np.sin(u)]
    z=p[:,2]-np.median(p[:,2]);w=wt
    for _ in range(3):
        v=np.linalg.lstsq(h*w[:,None],z*w,rcond=None)[0]
        res=z-h@v
        w=wt*np.minimum(1,.15/np.maximum(abs(res),.0001))**.5
    return dict(n=len(z),same=v[-2],quad=v[-1],amp=np.hypot(*v[-2:]),mae=np.median(abs(res)))
def run():
    rows=[];scores=[]
    for site,s0 in zip('NS',['598640','597640']):
        f=area(site,2019)
        m=getmask(site,f)
        for k in targets(site):
            for d in ([7,11,16]if k in ['N3-L2','F-запад','F-восток']else [12,22]):
                rows.append(dict(id=k,site=site,r=d,**signal(f,m,known[k],d)))
        for t in dates[:7]+[dates[i]for i in [7,9,10,11]]:
            p0=points(cloud(s0,t));p=use_points(p0,m,f)
            tree=cKDTree(p[:,:2])
            for q in rows:
                if q['site']!=site:continue
                k=q['id'];d=q['r'];c=known[k]
                a=p[tree.query_ball_point(c,d)]
                scores.append(dict(id=k,r=d,series=t,**measure(a,c,q,d)))
        print(site,len(rows),flush=True)
    out('furrows.csv',rows,nd=6)
    out('furrow-times.csv',scores,nd=6)
if __name__=='__main__':run()
