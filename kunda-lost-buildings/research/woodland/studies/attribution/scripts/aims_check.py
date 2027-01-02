"""Проверка общей причины у сходных линий и выбор нескольких условий одновременно."""
from aims_test import *
def condition():
    rows=[];obs=[]
    for group0,ids0 in [('L',L),('N',N),('A–F',S)]:
        n=len(ids0);nets=allroads(n==9);p=allperms(n)
        d=np.array([[float(next(r['toward']for r in area0 if r['id']==k and r['layer']==layer))for k in ids0]for layer in nets])
        u=unit(d).transpose(1,2,0).reshape(len(d),-1)
        best=np.full((len(p),len(nets)),-1.)
        pa=np.full((len(p),len(nets)),-1.)
        best0=np.full((len(p),len(nets)),-1.)
        et=np.array([pointmap[k]['ETAK']for k in ids0])
        same=np.all(et[p]==et,axis=1)
        for y,t in product(years,variants+['az7','az9']):
            obs0=hv(t,ids0,y)
            z=np.cos(np.radians(obs0[p][:,None,:]-d[None,:,:]))
            acc=z.mean(2)
            drop=(acc*n-z.min(axis=2))/(n-1)
            best=np.maximum(best,acc)
            pa=np.maximum(pa,drop)
            if t=='1м'and y==2021:best0=acc
        # Один общий перебор исключений, слоёв, параметров и лет.
        for tag,z in [('все с исключением',pa),('все девять или шесть',best),('полоса 1 м',best0)]:
            for label,idx in [('всем',np.ones(len(p),bool)),('вдоль одного пути',same)]:
                for zone,h in [('ETAK',z[idx,0]),('лучшая сеть',z[idx].max(1))]:
                    rows.append(dict(group=group0,tactic=tag,assign=label,layer=zone,
                        tail=np.sum(h>=h[0]-1.e-9),n=len(h),score=h[0],fraction=np.mean(h>=h[0]-1.e-9)))
        # Сеть и склон держим фиксированными. Меняем знак на всей оси или отдельно у каждой.
        for y,t in product(years,variants):
            theta=hv(t,ids0,y)
            at=np.cos(np.radians(theta-d[0]))
            for lab in ['9–15 м','14–24 м']:
                fall=np.array([float(next(r['toward']for r in area0 if r['id']==k and r['layer']==lab))for k in ids0])
                sr=np.cos(np.radians(theta-fall))
                obs.append(dict(group=group0,method=t,year=y,slope=lab,
                       toward_path=np.sum(at>0),downhill=np.sum(sr>0),toward_not_down=np.sum((sr<0)&(at>0)),
                       cos_path=np.mean(at),cos_drop=np.mean(sr),advantage=np.mean(at-sr),p_flip=np.mean(flips(n)@(at-sr)>=(at-sr).sum()-1.e-9)))
        print(group0,flush=True)
    out('aim-family.csv',rows,nd=7)
    out('aim-slope.csv',obs)
def rows_and_margins():
    rows=[]
    for group0,ids0 in [('N',N),('L',L),('A–F',S)]:
        for k in ids0:
            row=dict(id=k,low=headings([k],2021,'1м')[0])
            for radius in ['12','22']:
                a=next(q for q in dt('furrows')if q['id']==k and q['r']==radius)
                row0=next(q for q in dt('area-time')if q['id']==k and q['series']=='2014_madal')
                front=float(a['axis'])
                rows.append(dict(**row,r=radius,trees14=row0['p90'],furrow=front,
                    sep=angleaxis(row['low'],front),normal=angleaxis(row['low'],front+90.),
                    sharp=a['sharp'],amplitude=a['amplitude']))
    out('aim-strips.csv',rows)
if __name__=='__main__':rows_and_margins();condition()
