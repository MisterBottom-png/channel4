"""Контроль различимости. Сравнение медианных форм, без оценки вероятности назначения."""
from oj import *
from collections import Counter
from itertools import combinations
from functools import lru_cache

idx={r['id']:r for r in dt('bench-index')}
file=dt('bench-measure')
cases=list(dict.fromkeys(r['проба']for r in file))
meas={(r['id'],r['проба']):r for r in file}
assert len(meas)==len(file)==len(idx)*len(cases)
base=['землянка','машина','огневая','картофель']
more=base+['погреб','силос','добыча','гражданское','подполье']
valid=['центр','план','объект','район']
target=['цель','модель']
def site(k):return idx[k]['участок']
def group_(k):return idx[k]['тип']
def level(k):return idx[k]['уровень']
def home(k):return idx[k]['страна']
def block(k):
    u=site(k)
    if u.startswith('Коверхар'):return 'Коверхар'
    if home(k)=='FI':return u if group_(k)=='картофель'else 'Запад Ханко'
    return 'EE'+u[:3]
def num(v):return float(v)if v else np.nan
def loc(k,t):
    return xyz(idx[k],'E0','N0')+xyz(meas[k,t],'cx','cy')
def measured(k,t):return meas[k,t]['статус']=='измерено'
@lru_cache(None)
def slots(t):
    # Не даём двум меткам описать одну и ту же впадину. У спорной пары разных классов убрать обе.
    eligible=[k for k in idx if level(k)in valid and measured(k,t)]
    ell={k:loc(k,t)for k in eligible}
    lost={}
    for k,j in combinations(eligible,2):
        if home(k)!=home(j)or np.linalg.norm(ell[k]-ell[j])>=2.5:continue
        if group_(k)!=group_(j):
            lost[k]=j;lost[j]=k
        else:
            def dist(i):return (valid.index(level(i)),np.linalg.norm(xyz(meas[i,t],'cx','cy')),i)
            best,other=sorted((k,j),key=dist)
            lost[other]=best
    return [k for k in eligible if k not in lost],lost
@lru_cache(None)
def feat(k,t):
    r=meas[k,t]
    f=lambda i:float(r[i])
    d=f('глубина')
    dim=np.log([f(i)for i in ['длина','ширина','глубина','выемка','дно']]+[.20+f('насыпь')])
    rel=np.array([np.log(f('вытянутость')),f('заполнение'),f('доля_низ'),f('доля_объём'),
        f('смещение_дна'),f('адапт_гребень')/d,f('адапт_контраст')/d,f('адапт_относ'),
        f('уклон_борт')*f('ширина')/d,np.log1p(f('баланс'))])
    return np.r_[dim,rel]
def matching(t,lev=valid,classes=base):
    return [k for k in slots(t)[0]if level(k)in lev and group_(k)in classes]
def predict(train,test,t,classes,path):
    # Один голос на участок и тип. Делитель признака — разброс только учебных участков.
    s=defaultdict(list)
    for k in train:s[group_(k),site(k)].append(feat(k,t))
    if not s:return
    g=np.array([i for i,j in s])
    c=np.stack([np.median(v,axis=0)for v in s.values()])
    spread=np.maximum(.025,np.quantile(c,.75,axis=0)-np.quantile(c,.25,axis=0))
    counts=Counter(g)
    labels=[i for i in classes if counts[i]]
    if len(labels)<2:return
    cent=np.stack([np.median(c[g==i],axis=0)for i in labels])
    for k in test:
        a=np.abs((feat(k,t)-cent)/spread)
        dim=a[:,:6].mean(1)
        rel=a[:,6:].mean(1)
        for how,w in [('размер',dim),('профиль',rel),('вместе',(dim+rel)/2)]:
            j,h=np.argsort(w)[:2]
            real=group_(k)
            yield dict(проба=t,отбор=path,способ=how,id=k,участок=site(k),тип=real,уровень=level(k),
                опора=counts[real],классов=len(labels),ближе=labels[j],расстояние=w[j],далее=labels[h],второе=w[h],
                отрыв=w[h]-w[j],**{i:z for i,z in zip(labels,w)})
def main():
    det=[];rep=[];match=[];stats=[];hits=[];ranges=[];dups=[]
    for t in cases:
        for i,k in slots(t)[1].items():dups.append([t,i,k,group_(i),group_(k),np.linalg.norm(loc(i,t)-loc(k,t))])
        for r in sorted(set(group_(k)for k in idx)):
            ks=[k for k in idx if group_(k)==r]
            p=[k for k in ks if measured(k,t)]
            u=[k for k in p if k in slots(t)[0]]
            det.append(dict(проба=t,тип=r,всего=len(ks),измерено=len(p),пригодно=len(u),
                участков=len(set(map(site,u))),**Counter(meas[k,t]['статус']for k in ks if k not in p)))
        for k,r in idx.items():
            if not r['вход']:continue
            m=meas[k,t]
            hits.append([t,k,r['вход'],m['статус'],m['аз_выход'],diff(num(r['вход']),num(m['аз_выход'])),
                     m['адапт_аз'],diff(num(r['вход']),num(m['адапт_аз']))])
        for mode,classes,levelset,leave in [('участки',base,valid,site),('районы',base,valid,block),
                 ('без зон',base[:3],valid[:3],site),('широкий',more,valid,site)]:
            ids=matching(t,levelset,classes)
            # Редкие типы не обучать по одному участку. Состав сохраняется во всех разбиениях пробы.
            if mode=='широкий':
                classes=[x for x in classes if len({site(k)for k in ids if group_(k)==x})>=3]
                ids=[k for k in ids if group_(k)in classes]
            preds=[]
            for unit in sorted(set(map(leave,ids))):
                train=[k for k in ids if leave(k)!=unit];test=[k for k in ids if leave(k)==unit]
                assert not set(map(site,train))&set(map(site,test))
                preds+=list(predict(train,test,t,classes,mode))
            for how in ('размер','профиль','вместе'):
                a=[r for r in preds if r['способ']==how]
                for x in classes:
                    v=[r for r in a if r['тип']==x]
                    p=[r for r in v if r['опора']]
                    good=defaultdict(list)
                    for r in p:good[r['участок']].append(r['ближе']==x)
                    score=np.mean([np.mean(i)for i in good.values()])if good else np.nan
                    stats.append(dict(проба=t,отбор=mode,способ=how,тип=x,всего=len(v),нет_опоры=len(v)-len(p),
                        оценено=len(p),участков=len(good),угадано=sum(r['ближе']==x for r in p),доля_по_участкам=score,
                        **{i:sum(r['ближе']==i for r in p)for i in classes}))
            # Сохраняем полную проверку по объекту для основных и различающихся проб.
            if t in ('осн','волна','редко1'):rep+=preds
            if mode=='районы':continue
            check=[k for k in idx if measured(k,t)and (level(k)in target or group_(k)=='неясно')]
            for r in predict(ids,check,t,classes,mode):
                if t!='осн'and level(r['id'])!='цель':continue
                match.append(r)
    for k in idx:
        sample=[meas[k,t]for t in cases if measured(k,t)]
        if not sample:continue
        row=dict(id=k,тип=group_(k),уровень=level(k),замеров=len(sample))
        for i in 'длина ширина глубина дно дно_пологая_часть выемка насыпь уклон_борт адапт_уклон адапт_контраст'.split():
            val=[num(r[i])for r in sample]
            row[i+'_мин'],row[i+'_макс']=min(val),max(val)
        ranges.append(row)
    out('bench-detections.csv',det)
    out('bench-cv.csv',rep)
    out('bench-scores.csv',stats)
    out('bench-match.csv',match)
    out('bench-ranges.csv',ranges)
    out('bench-doors.csv',hits,'проба id описание статус аз_8_5м ошибка_8_5м аз_край ошибка_край')
    out('bench-duplicates.csv',dups,'проба исключён сосед тип1 тип2 метров')
if __name__=='__main__':main()
