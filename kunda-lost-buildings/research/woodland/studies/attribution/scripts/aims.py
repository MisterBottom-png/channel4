"""Куда смотрит провал и куда направлена ось. Угол между направлением и местной целью не дихотомизируется.
Проверяются также фрагменты карт с альтернативными привязками."""
from links import *
import woodland as wo
from tiigi46 import cp
from functools import lru_cache
from itertools import permutations, product
from scipy.spatial.distance import pdist,cdist
keys=N+L+S
groups={'N':N,'L':L,'A–F':S,'A–E':S[:5],'без A,C':list('BDEF'),'N без N2':N[:1]+N[2:],
        'N без N7':N[:6]+N[7:],'L без L7':L[:6]+L[7:]}
def angleaxis(x,y):
    return abs(((np.asarray(x)-np.asarray(y)+90)%180)-90)
def corrected_kk():
    # Только участок с южными опорами. На остальной части карты этот пересчёт не применять.
    return [(nm,LineString(wo.abs0(wo.apply(pp,wo.fit(cp)))))for nm,pp in wo.routes['kk'].items()if nm in ['south','tiigi']]
def parts(north=False):
    """Фрагменты квартальных просек и внешних меж отдельно от путей."""
    z={}
    if north:
        for y,pts in [(1921,wo.corn21),(1931,wo.b76)]:
            z[f'квартал {y}']=[('линия',wo.feature(y,LineString,pts))]
    else:
        for y,pts in [(1921,wo.g21),(1931,wo.g31)]:
            z[f'межа {y}']=[('линия',wo.feature(y,LineString,pts))]
        z['межа кк']=[('линия',LineString(wo.abs0(wo.apply(wo.g40,wo.fit(cp)))))]
        z['север Тийги']=[('линия',LineString(wo.abs0(cp[:2,2:])))]
    return z
def allroads(isnorth):
    d=roadsets()
    if not isnorth:d['kk-м']=corrected_kk()
    return d
def foot(x,paths):
    name,g,dist,a,p=road_at(x,paths)
    # Перпендикулярной цели иногда нет, тогда ближайшей оказывается вершина.
    length=g.project(Point(x))
    return dict(feature=str(name),distance=dist,toward=a,end=int(min(length,g.length-length)<.001),east=p[0],north=p[1])
def layerdata():
    rows=[];tests=[];hist=[]
    for site,ids0 in [('N',N+L),('S',S)]:
        isN=site=='N'
        slopes=background(smooth(area(site,2021)),np.array([xy[k]for k in ids0]))
        route=allroads(isN)
        lot=parts(isN)
        for k,r in zip(ids0,slopes):
            x=xy[k];ax=headings([k],2021,'ось')[0];angle=headings([k],2021,'1м')[0]
            hdr=dict(id=k,low=angle,axis=ax)
            for typ,d in [('дорога',route),('граница',lot)]:
                for label,lines0 in d.items():
                    info=foot(x,lines0)
                    d0=info['toward']
                    rows.append(dict(**hdr,kind=typ,layer=label,**info,angle=diff(angle,d0),axis_dev=angleaxis(ax,d0)))
            for t,pars in [('9–15 м',getgrid(k,2021)['b']),('14–24 м',r)]:
                a=az(*(-pars[:2]))
                rows.append(dict(**hdr,kind='уклон',layer=t,feature='вниз',distance='',toward=a,
                         end='',east='',north='',angle=diff(angle,a),axis_dev=angleaxis(ax,a),grade_pct=100*np.linalg.norm(pars[:2])))
            for t,pp in [(1921,wo.corn21 if isN else wo.g21),(1931,wo.b76 if isN else wo.g31),(1858,None)]:
                for lab,mat in wo.ensemble(t).items():
                    lines0=wo.lines(t,mat)
                    q=dict(**hdr,layer=t,variant=lab)
                    for nm,net in [('ближняя',lines0),('без слабой',{tt:p for tt,p in lines0.items()if tt not in ['weak','track']})]:
                        info=foot(x,list(net.items()))
                        hist.append(dict(**q,kind=nm,**info,angle=diff(angle,info['toward']),axis_dev=angleaxis(ax,info['toward'])))
                    if pp:
                        info=foot(x,[('рубеж',wo.feature(t,LineString,pp,mat))])
                        hist.append(dict(**q,kind='граница',**info,angle=diff(angle,info['toward']),axis_dev=angleaxis(ax,info['toward'])))
    out('aim-layers.csv',rows)
    out('aim-layers-test.csv',hist)
    return rows
@lru_cache(None)
def allperms(n):
    from math import factorial
    return np.fromiter((k for a in permutations(range(n))for k in a),dtype=np.int16,count=factorial(n)*n).reshape(-1,n)
@lru_cache(None)
def flips(n):
    return np.array(list(product([1,-1],repeat=n)))
def dist_score(ang,to,axis=False):
    return (angleaxis if axis else diff)(ang,to)
def direct(ang,to,axis=False,perms=False):
    # Перестановка связывает наблюдаемые направления с другими местами той же группы.
    # Начальная строка всегда исходная.
    k=len(ang)
    mat=dist_score(ang[:,None],to[None,:],axis)
    cos=np.cos(np.radians(mat*(2 if axis else 1)))
    ip=allperms(k);cols=np.arange(k)
    a=np.diag(mat)
    s=np.diag(cos)
    score=s.mean();dev=a.mean()
    # Полное распределение при всех перестановках, включая исходную и равные результаты.
    c=cos[ip,cols].mean(1)
    v=mat[ip,cols].mean(1)
    counts=dict(cosine=score,deg=dev,max_deg=a.max(),p_deg=np.mean(v<=dev+1.e-9),p_cos=np.mean(c>=score-1.e-9),
           n_perm=len(ip),perm_cos=c.mean(),perm_deg=v.mean(),
           toward=''if axis else int((s>1.e-8).sum()),p_flip=''if axis else np.mean((flips(k)@s/k)>=score-1.e-9))
    return counts,c
def heading_stats(label,ids0,t,angles):
    n=len(ids0)
    k=2 if t=='ось'else 1
    v=unit(angles*k).mean(axis=1)
    ag=az(*v)/k
    test=dist_score(angles,ag,k==2)
    lo=(unit(angles*k).sum(axis=1)[:,None]-unit(angles*k))/(n-1)
    alt=az(*lo)/k
    r=np.linalg.norm(v)
    omitted=np.linalg.norm(lo,axis=0)
    return dict(mean=ag,resultant=r,spread_deg=test.mean(),largest=test.max(),
                south_dev=dist_score(angles,180,k==2).mean(),min_omit=omitted.min(),max_omit=omitted.max(),
                best_drop=ids0[omitted.argmax()],worst_drop=ids0[omitted.argmin()],
                loo_error=np.median(dist_score(angles,alt,k==2)),loo_worst=dist_score(angles,alt,k==2).max())
def run():
    data=layerdata()
    info=[];results=[];combos=[]
    for label,ids0 in groups.items():
        table=[r for r in data if r['id']in ids0]
        labels=list(dict.fromkeys(r['layer']for r in table))
        for y in (years if label in ['N','L','A–F']else [2021]):
            for t in (variants+['ось'] if label in ['N','L','A–F']else ['1м','ось']):
                angles=headings(ids0,y,t)
                base=dict(group=label,n=len(ids0),year=y,method=t)
                core=heading_stats(label,ids0,t,angles)
                info.append(dict(**base,**core))
                # Все доступные дорожные сети совместно, с повторением выбора лучшей.
                zscores=[];ks=[];other=[]
                for name in labels:
                    dest={r['id']:r for r in table if r['layer']==name}
                    bearings=np.array([dest[k]['toward']for k in ids0])
                    kind=dest[ids0[0]]['kind']
                    stats,v=direct(angles,bearings,t=='ось')
                    results.append(dict(**base,kind=kind,layer=name,**stats))
                    if kind=='дорога':
                        zscores.append(v);ks.append(name)
                    else:other.append(v)
                z=np.array(zscores)
                all0=np.vstack(zscores+other)
                counts=np.sum(z.max(0)>=z[:,0].max()-1.e-9)
                p_all=np.mean(all0.max(0)>=all0[:,0].max()-1.e-9)
                combos.append(dict(**base,best_road=ks[z[:,0].argmax()],max_cos=z[:,0].max(),layers=len(ks),
                    tail=counts,total=z.shape[1],p_roads=counts/z.shape[1],all_max=all0[:,0].max(),p_all=p_all))
        print(label,flush=True)
    out('aim-test.csv',results,nd=7)
    out('aim-best.csv',combos,nd=7)
    # Случайные направления только как ориентир плотности, не как модель реального расположения.
    for n in (9,6):
        rng=np.random.default_rng(31124+n)
        bank=[]
        for _ in range(10):
            ang=rng.uniform(0,2*np.pi,(20000,n));u=np.exp(1j*ang);s=u.sum(1)
            bank.append(np.c_[abs(s/n),np.max(abs((s[:,None]-u)/(n-1)),axis=1)])
        bank=np.vstack(bank)
        for row in info:
            if row['n']!=n:continue
            row.update(p_any=np.mean(bank[:,0]>=row['resultant']),p_any_drop=np.mean(bank[:,1]>=row['max_omit']),
                       trials=len(bank))
    out('aim-mean.csv',info,nd=7)
if __name__=='__main__':run()
