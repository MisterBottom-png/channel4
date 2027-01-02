"""Проверки влияния отбора направлений и пределов поиска. Контрольные окна на том же грунте."""
from aims import *
from shapely.geometry import MultiPoint
from scipy.optimize import linear_sum_assignment
kdata={(r['id'],int(r['year'])):r for r in data('screen-measures')}
pointmap={r['id']:r for r in dt('index75')}
area0=dt('aim-layers')
def hv(name,ids,y):
    if name in ['az7','az9']:return np.array([float(kdata[k,y][name])for k in ids])
    return headings(ids,y,name)
def roadbest():
    rows=[];prop=[]
    for group0,ids0 in [('L',L),('N',N),('A–F',S)]:
        n=len(ids0);nets=allroads(n==9);p=allperms(n)
        d=np.array([[float(next(r['toward']for r in area0 if r['id']==k and r['layer']==layer))for k in ids0]for layer in nets])
        u=unit(d).transpose(1,2,0).reshape(len(d),-1)
        best=np.full((len(p),len(nets)),-1.)
        course=[]
        for y,t in product(years,variants+['az7','az9']):
            obs=hv(t,ids0,y)
            vectors=unit(obs).T
            v=vectors[p].reshape(len(p),2*n)@u.T/n
            best=np.maximum(best,v)
            course.append((y,t,obs))
        for mode,stat in [('все',np.max(best,axis=1)),('ETAK',best[:,0])]:
            rows.append(dict(group=group0,method=mode,max_score=stat[0],tail=np.sum(stat>=stat[0]-1.e-8),
               total=len(stat),fraction=np.mean(stat>=stat[0]-1.e-8)))
        # Исключить по очереди любую одну точку. Повторить выбор лучшей сети и исключение.
        # Углы от одного метода. Можно выкинуть худшее соответствие, но не два.
        theta=hv('1м',ids0,2021)
        opt=np.full(len(p),-1.)
        for m,t in zip(nets,d):
            dev=np.cos(np.radians(theta[p]-t[None,:]))
            scores=(np.sum(dev,axis=1)-np.min(dev,axis=1))/(n-1)
            opt=np.maximum(opt,scores)
            prop.append([group0,m,scores[0],ids0[np.argmin(dev[0])],np.mean(scores>=scores[0]-1e-8)])
        rows.append(dict(group=group0,method='выбор исключения и карты, 1 м',max_score=opt[0],tail=np.sum(opt>=opt[0]-1.e-8),total=len(opt),fraction=np.mean(opt>=opt[0]-1.e-8)))
    out('aim-joint.csv',rows,nd=7)
    out('aim-drop.csv',prop,'group layer max_score omit fraction',nd=7)
def limits():
    centers={lab:MultiPoint([xy[k]for k in ids]).convex_hull for lab,ids in [('N',N),('A–F',S)]}
    rows=[]
    for lev in [.18,.22,.28]:
        fram=read(I/f'data/candidates{lev}.csv')
        for lab,geom in centers.items():
            short=[]
            for r in fram:
                q=xyz(r,'east','north')
                if not(5.5<=float(r['length_m'])<=12 and float(r['length_m'])>=2*float(r['width_m']) and float(r['background_range_m'])<=.80):continue
                k=min(allpoints,key=lambda k:np.linalg.norm(q-allpoints[k]))
                err=np.linalg.norm(q-allpoints[k])
                short.append((geom.distance(Point(q)),k,err))
            for w in [50,55,80,90,100,150,300]:
                chosen=[k for d,k,e in short if d<=w and e<=2]
                missed=[k for d,k,e in short if d<=w and e>2]
                if not chosen:continue
                for kind in ['az7','az9']:
                    for y in years:
                        a=hv(kind,chosen,y)
                        d=np.array([float(pointmap[k]['road_deg'])for k in chosen])
                        dev=diff(a,d)
                        rows.append(dict(focus=lab,threshold=lev,margin=w,n=len(chosen),missing=len(missed),ids=' '.join(chosen),year=y,method=kind,
                                 mean_deg=np.mean(dev),p90=np.percentile(dev,90),toward=np.sum(dev<90),cosine=np.cos(np.radians(dev)).mean()))
    out('aim-extend.csv',rows)
def polar(t,axis=1):
    return abs(np.exp(1j*np.radians(t*axis)).mean(-1))
def controls():
    info=[];pairs=[]
    for group0,primary in [('N',N),('A–F',S)]:
        for code in ['фон','габариты','ширина']:
            # На обоих полётах есть направление, нижний предел глубины 45 см. Для строгого контроля 3.3 м.
            refs=[k for k in allpoints if k.startswith('T')and pointmap[k]['soil']=='LI'and
                  all(float(kdata[k,y]['W'])>=(3.3 if code=='ширина'else 2.65)and float(kdata[k,y]['L'])>=3.7 and
                      float(kdata[k,y]['depth'])>=.45 and float(kdata[k,y]['grade_pc'])<=3 and
                      np.isfinite(float(kdata[k,y]['az9'])) for y in years)]
            def vars0(k):
                kw=kdata[k,2021]
                dim=[float(kw['L'])/3,float(kw['W'])/2,float(kw['depth'])/.5]if code=='габариты'else[]
                return [float(kw['grade_pc'])/.5,float(pointmap[k]['road_dist_m'])/20]+dim
            score=cdist([vars0(k)for k in primary],[vars0(k)for k in refs])
            ii,jj=linear_sum_assignment(score)
            if len(ii)!=len(primary):
                info.append(dict(group=group0,selection=code,candidates=len(refs),controls='недостаточно'))
                continue
            alt=[refs[j]for j in jj]
            for i,j in zip(ii,jj):
                r=primary[i];s=refs[j]
                pairs.append([group0,code,r,s,score[i,j],pointmap[r]['road_dist_m'],pointmap[s]['road_dist_m'],
                              kdata[r,2021]['grade_pc'],kdata[s,2021]['grade_pc'],kdata[r,2021]['W'],kdata[s,2021]['W']])
            for typ,y in product(['az7','az9'],years):
                a=hv(typ,primary,y);b=hv(typ,alt,y)
                g=np.where(flips(len(a))==1,a,b)
                h=np.where(flips(len(a))==1,b,a)
                v=polar(g)-polar(h)
                ded=np.cos(np.radians(g-180)).mean(1)-np.cos(np.radians(h-180)).mean(1)
                info.append(dict(group=group0,selection=code,candidates=len(refs),controls=' '.join(alt),year=y,method=typ,
                      R=polar(a),refR=polar(b),Rtail=np.sum(v>=v[0]-1.e-9),south=ded[0],
                      south_tail=np.sum(ded>=ded[0]-1.e-9),total=len(v)))
    out('aim-control.csv',info,nd=6)
    out('aim-pairs.csv',pairs,'group selection id control cost dist ref_dist slope ref_slope width ref_width')
def hist():
    rows=[]
    a=dt('aim-layers-test')
    for group0,primary in [('N',N),('L',L),('A–F',S)]:
        for y,kind in product([1858,1921,1931],['ближняя','без слабой','граница']):
            sub=[r for r in a if r['kind']==kind and r['id']in primary and int(r['layer'])==y]
            for option in dict.fromkeys(r['variant']for r in sub):
                rr=[r for r in sub if r['variant']==option]
                f=np.array([float(r['angle'])for r in rr])
                axis=np.array([float(r['axis_dev'])for r in rr])
                rows.append(dict(group=group0,layer=y,kind=kind,variant=option,mean=f.mean(),axis_mean=axis.mean(),
                    parallel=np.mean(abs(f-90)),toward=np.sum(f<90),close=sum(float(r['distance'])<5 for r in rr)))
    out('aim-fitcheck.csv',rows)
if __name__=='__main__':limits();controls();hist();roadbest()
