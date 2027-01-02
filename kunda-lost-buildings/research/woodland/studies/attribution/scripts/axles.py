"""Проверка дна отдельно по расстоянию между колёсами. Без допущения, что машина тут была."""
from area_grid import *
from templates import check_rect
from rim import centres, pos, optimize, ang2
from woodland import lines as oldlines
import shapely
from shapely.geometry import LineString
mark=next(r for r in dt('sport-all')if r['mark']=='3' and r['contour']=='0.22')
loc=allpoints|{'M3':xyz(mark,'e','n')}
test=N+L+['M3']+S+['T51','T66','T67','T68']
def nside(k):return loc[k][1]>6598000
def model(k,y):
    if k!='M3':return getgrid(k,y)
    p=points(cloud('598640',f'{y}_madal'),(2,))
    a=p[np.sum((p[:,:2]-loc[k])**2,axis=1)<22**2]-np.r_[loc[k],0.]
    z,dist=grid(a)
    pp=np.array([plane(a,i,j)[0]for i,j in [(9,15),(8,12),(11,17)]])
    g=ndi.gaussian_filter(field(z,pp[0]),.15/step)
    return dict(z=z,dist=dist,b=pp[0],planes=pp,g=g)
def roadsets():
    nets={'ETAK':[(str(a['etak_id']),b)for a,b in roads()]}
    for year in [1858,1921,1931,'ew','kk','1948']:
        nets[str(year)]=list(oldlines(year).items())
    return nets
def bestband(f):
    b=f['b'];h=f['g']
    c=centres(h)[2]
    band=np.linspace(-1.2,1.2,25)[None,None,:];s=np.arange(0,8.51,.1)[None,:,None]
    heights=along(h,*pos(ang2[:,None,None],c,s,band))
    return float(ang2[np.quantile(heights,.9,axis=2).max(axis=1).argmin()])
def planefit(f):
    g=f['g']
    return -np.percentile(g[domain(g)],5)
def oriented(angle,low):
    return float((angle+(180 if diff(angle,low)>90 else 0))%360)
def testfloor(k,y):
    f=model(k,y)
    low=float(pathpar(k,y,'техника')['angle']) if k!='M3' else bestband(f)
    h=f['g']
    depth=planefit(f)
    beta=box(domain(h))[2]
    # Края базового прямоугольника охватывают центры колёс с округлением до 5 см.
    configs={'ступицы':(3.35,1.40),'полоса':(3.35,1.80),'проект':(4.5,2.50)}
    rows=[]
    for r in check_rect(h,k,y,beta,depth,configs):
        if r['inset']!=0:continue
        theta=oriented(r['angle'],low)
        delta=np.array([r['shiftE'],r['shiftN']])
        u=unit(theta)
        # Середины колёс в статике. Угол и положение определены площадкой, без привязки к дороге.
        axles=np.array([[-1.67,-.7025],[-1.67,.7025],[1.67,-.71],[1.67,.71]])
        e,n=pos(theta,delta,*axles.T)
        z=along(h,e,n)
        flat=along(ndi.gaussian_filter(f['z'],.15/step),e,n)
        r.update(face=theta,low=low,off_axis=diff(theta,low),at_wheels_m=z.max()+depth,
                 wheel_relief_m=np.ptp(flat),depth=depth,front_m=flat[:2].mean(),
                 back_m=flat[2:].mean(),e_m=delta[0]+loc[k][0],n_m=delta[1]+loc[k][1],
                 p95_range_m=np.quantile(along(f['dist'],e,n),.95))
        rows.append(r)
    near=np.array([b[:2]@unit(low)for b in f['planes']])
    def wide(t):
        # Оценка общего тренда с большего расстояния. Точки дорог не исключены, высокая доля отвалов может влиять.
        sel=(np.hypot(*t.T)>=19)&(np.hypot(*t.T)<34)
        w=t[sel]
        a=surface(smooth(area('N'if nside(k)else'S',y)),w+loc[k])
        p=np.c_[w,a];p=p[np.isfinite(a)]
        b,sc,nn=plane(p,19,34)
        return b[:2]@unit(low)
    m=np.arange(-33.5,34,1.)
    far=wide(np.stack(np.meshgrid(m,m),-1).reshape(-1,2))
    b=f['b']
    obj=dict(id=k,year=y,low=low,slope=np.linalg.norm(b[:2]),fall=az(*-b[:2]),
             up=near[0],up8=near[1],up11=near[2],up19=far,change_m=near[0]*9)
    return rows,obj
if __name__=='__main__':
    rows=[];stats0=[]
    for y in years:
        for k in test:
            a,r=testfloor(k,y)
            rows.extend(a);stats0.append(r)
            if k in ['L1','T68']:print(y,k,flush=True)
    out('axles.csv',rows)
    out('axles-slope.csv',stats0,nd=6)
