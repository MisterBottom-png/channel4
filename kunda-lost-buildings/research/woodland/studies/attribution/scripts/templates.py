"""Что физически помещается и что остаётся при уменьшении дна. Не распознаватель назначения."""
from ground import *
from itertools import combinations
def check_rect(g,k,y,beta,d,recipes):
    # Прямоугольник в горизонтальной проекции. Кандидатные центры не далее 2,5 м от основной точки.
    # Поворот относительно севера. N/E локальны, знак положительный вверх по правой оси.
    u,v=np.meshgrid(np.arange(-165,166)*.05,np.arange(-165,166)*.05)
    window=(u**2+v**2<=2.47**2)
    xs,ys=np.where(window)
    boxes={}
    for code,(l,w) in recipes.items():
        for loss in [0,.25,.5]:
            # шаг 5 см включает оба края. Для чётного числа узлов центр сдвинут на половину шага
            a,b=[int(round((dim-2*loss)/.05))+1 for dim in [l,w]]
            boxes.setdefault((a,b),[]).append((code,loss))
    fits={ab:(1e9,)for ab in boxes}
    angles=np.unique(np.r_[np.arange(0.,180.,5.),(beta+np.arange(-6,7,2))%180])
    kernels={key:np.ones((key[1],key[0]),np.uint8)for key in boxes}
    for t in angles:
        s,c=unit(t)
        x=u*s+v*c; yy=u*c-v*s
        field=cv.remap(g.astype('f'),(x*10+145).astype('f'),(yy*10+145).astype('f'),cv.INTER_LINEAR)
        for ab,ker in kernels.items():
            val=cv.dilate(field,ker)[xs,ys]
            j=val.argmin()
            if val[j]<fits[ab][0]:
                a,b=xs[j],ys[j]
                du,dv=[-.025 if n%2==0 else 0 for n in ab]
                fits[ab]=(float(val[j]),t,x[a,b]+du*s+dv*c,yy[a,b]+du*c-dv*s)
    for ab,z in fits.items():
        for code,loss in boxes[ab]:
            yield dict(id=k,year=y,template=code,inset=loss,length=(ab[0]-1)*.05,width=(ab[1]-1)*.05,
                       highest_m=z[0],above_floor_m=z[0]+d,angle=z[1],shiftE=z[2],shiftN=z[3],
                       deep20=int(z[0]+d<=.2 and z[0]<=-.1),deep40=int(z[0]+d<=.4 and z[0]<=-.1),
                       within20=int(z[0]<=-.2),within10=int(z[0]<=-.1))
def placement():
    rows=[]
    for group0,items in [('N',N),('L',L),('N+L',N+L),('A–F',S),('A–E',S[:5]),('A–G',S+['G'])]:
        ds={k:min(np.linalg.norm(xy[k]-xy[j])for j in items if k!=j)for k in items}
        for u,w in combinations(items,2):
            d=np.linalg.norm(xy[u]-xy[w])
            rows.append(dict(group=group0,u=u,v=w,d_m=d,nearestU=ds[u]==d,nearestV=ds[w]==d,below30=d<30,below50=d<50))
        print(group0,'min',round(min(ds.values()),2),'ближайший 30–50',sum(30<=d<=50 for d in ds.values()),'пар < 50',sum(r['below50']for r in rows if r['group']==group0))
    out('spacing.csv',rows)
def summary(rows):
    summed=[]
    for group0,items in [('N',N),('L',L),('A–F',S),('G',['G'])]:
        for rec in dt('designs'):
            code=rec['код']
            for inset in [0,.25,.5]:
                xx=[r for r in rows if r['id']in items and r['template']==code and float(r['inset'])==inset]
                row=dict(group=group0,n=len(items),template=code,inset=inset)
                for cond in ('deep20','deep40','within20','within10'):
                    a,b=[set(r['id']for r in xx if int(r['year'])==y and int(r[cond]))for y in years]
                    row[cond]=len(a&b)
                    row[cond+'_any']=len(a|b)
                    row[cond+'_ids']=' '.join(sorted(a&b))
                summed.append(row)
    out('fit-counts.csv',summed)
if __name__=='__main__':
    placement()
    recipes={r['код']:(float(r['длина_м']),float(r['ширина_м'])) for r in dt('designs')}
    entries=[]
    for r in dt('ground-check'):
        k,y=r['id'],int(r['year'])
        if k not in names:continue
        model=getgrid(k,y)
        entries.extend(check_rect(model['g'],k,y,float(r['bearing']),float(r['depth']),recipes))
    entries.sort(key=lambda r:(names.index(r['id']),r['year'],r['template'],r['inset']))
    out('fits.csv',entries,nd=3)
    summary(entries)
