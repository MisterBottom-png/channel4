"""Поперечная дорога от двора к просеке. Сопоставление изогнутой линии, в т.ч. с более ранней южной ветвью."""
from powerline import local,variants as register,abs0,org,apply,marks
from area_time import *
from aims import foot,corrected_kk
from shapely.ops import nearest_points
from woodland import lines
from shapely.geometry import LineString,Point
from scipy.spatial.distance import cdist
# Ручная трассировка до пересечения с главной просекой. Промежутки между штрихами интерполированы.
p61=np.array([[78,274],[110,281],[142,285],[171,281],[190,271],[211,254],[230,232],[251,193],[267,163],[281,132],[294,97],[300,82]])
# Размер пикселя .5 м, фрагмент 1961 г. из gh… от (1090,642). Затем местные опоры из powerline.
p61=(p61+[1090.5,642.5])*.5+[640175,-6598190]
p61=local(p61*[1,-1])
def bmap(seq):
    # фрагменты 2002 и 2009 из bmap… от (239,338)
    return (np.asarray(seq)+[239.5,338.5])*[.8,-.8]+[640510,6598180]
p02=bmap([[80,231],[92,228],[125,205],[140,198],[171,181],[193,167],[233,136],[262,118]])
p09=bmap([[94,220],[114,220],[125,214],[138,201],[176,180],[220,155],[252,132]])
road0={a['etak_id']:g for a,g in roads()}
cline=road0[5107991]
east=road0[5104314]
def locals61():
    for q in [141951,227887,40245]:
        for label,m in register(61,q):
            a=abs0(apply(p61,m)+org)
            d=np.linalg.norm(apply(marks[61],m)-marks[q],axis=1)
            yield (str(q),label,a,d)
def diagrams():
    for nm in ['kk','1948']:
        yield nm,'WMS',lines(nm)['tiigi']
    yield 'kk','местная',dict(corrected_kk())['tiigi']
    for k,t,p,d in locals61():
        yield '1961-'+k,t,LineString(p)
    for k,g in [('2002',p02),('2009',p09)]:
        yield k,'WMS',LineString(g)
    yield 'ETAK','отрезок',cline
def offsets():
    rows=[];tabs=[]
    sample=np.array([np.array(cline.interpolate(x,normalized=True).coords[0]) for x in np.linspace(0,1,101)])
    for k,u,g in diagrams():
        d0=np.array([g.distance(Point(x))for x in sample])
        cut=np.array(g.coords[-1])
        vec=unit(318.)
        o=xy['F']
        ix=g.intersection(LineString([o,o+110*vec]))
        ext=ix.distance(Point(o)) if not ix.is_empty else ''
        for j,c in enumerate(g.coords):
            rows.append([k,u,j,*c])
        res=dict(map=k,variant=u,ray=ext,crossE=cut[0],crossN=cut[1],diffcross=np.linalg.norm(cut-sample[-1]),
                 middle=d0[50],med=np.median(d0),max=d0.max(),share15=np.mean(d0<=15))
        for a in ('F','T68','стр.1024','A','B','C','D','E','G'):
            p=known[a]
            sn=foot(p,[(k,g)])
            tabs.append(dict(**res,id=a,distance=sn['distance'],toward=sn['toward'],end=sn['end'],
                           diff=diff(sn['toward'],318)if a=='F'else np.nan))
    out('trail-line.csv',rows,'sheet variant index E N')
    out('trail-position.csv',tabs)
    out('trail-anchors.csv',[[q,n,*d,np.sqrt(np.mean(d*d)),np.max(d)]for q,n,a,d in locals61()],
        'frame label bldg bridge farm junction forest stream rms max')
def straight(g):
    a,b=np.array(g.coords)[[0,-1]]
    v=b-a;v/=np.linalg.norm(v)
    return v,np.array([v[1],-v[0]])
def strip(g):
    # Отсчёт вдоль прямой, контроль поперечного сдвига относительно дуги.
    u,v=straight(g)
    p=np.asarray(g.coords)
    a=p[0]
    def vals(b):
        dx=(b-a)@u
        dy=(b-a)@v
        return dx,dy-np.interp(dx,(p-a)@u,(p-a)@v)
    return vals,(p[-1]-a)@u
def woods():
    picks={'поперёк':cline,'просека':east}
    q0=list(locals61())[1][2]
    picks['вся 1961']=LineString(q0)
    picks['двор 2009']=LineString(p09)
    print('контроль',round(east.length),list(east.coords)[::5])
    rows=[];bands=[];summ=[]
    b=smooth(area('S',2021))
    for t in dates[:7]:
        a=bare(clusters[0],t)
        z=a[:,2]-surface(b,a[:,:2])
        for route,g in picks.items():
            reg0,d=strip(g)
            x,y=reg0(a[:,:2])
            if route=='просека':d=cline.length
            for start,end in [(7,d-7)]+([(7,43),(43,d-7)] if route=='поперёк' else []):
                base=dict(series=t,road=route,start=start,end=end)
                j=(x>=start)&(x<end)&np.isfinite(z)
                if route=='просека':j&=(abs(y)<26)
                table=[]
                for off in range(-18,19):
                    hit=j&(abs(y-off)<=1.5)
                    a0=z[hit];m0=len(a0)
                    if m0<1:continue
                    record=dict(**base,off=off,n=m0,high=int((a0>6.).sum()),high_share=np.mean(a0>6.),below1=np.mean(a0<1.),p90=np.quantile(a0,.9),
                                p50=np.median(a0),ground=np.mean(a[hit,4]==2))
                    rows.append(record);table.append(record)
                mid=[a for a in table if a['off']==0]
                if not mid:continue
                sides=j&(np.abs(y)>=4)&(np.abs(y)<11)
                r=mid[0]
                sub=z[sides]
                bands.append(dict(**r,nside=len(sub),highside=np.mean(sub>6.)if len(sub)else np.nan,
                     low_side=np.mean(sub<1.)if len(sub)else np.nan,rank=1+sum(a['high_share']<r['high_share']for a in table),total=len(table)))
        print(t,len(rows),flush=True)
    out('trail-canopy.csv',rows)
    out('trail-compare.csv',bands)
if __name__=='__main__':
    offsets();woods()
