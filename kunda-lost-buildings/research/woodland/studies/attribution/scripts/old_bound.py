"""Независимая от растров проверка. В пределах допуска для каждой старой точки
используется самая неблагоприятная новая отметка класса 2. Старые XY без подгонки."""
from old_patch import *
def local(s,t,k):
    a=cloud(s,t)
    c=xy[k];x=a['x']+float(a['x0']-c[0]);y=a['y']+float(a['y0']-c[1])
    select=x*x+y*y<18.01**2
    pts=np.c_[x[select],y[select],a['z'][select],a['c'][select],a['p'][select],a['rn'][select],a['nr'][select]]
    return pts
def dupe(r,nu):
    other=r[r[:,3]==2]
    base,sig,n=plane(other[:,:3],10,18,dense=False)
    h=residual(r,base)
    rho=np.linalg.norm(r[:,:2]-cent[nu],axis=1)
    z=(rho<=2)
    return r[z],h[z],sig,n,r,h
def run():
    rows=[];stats=[];rec=[]
    for k in ['N4','C']:
        sign=-1. if k=='N4'else 1.
        old=dates[4];s=sheet(k)
        a,h,sig,n,_,_=dupe(local(s,old,k),k)
        m=np.isin(a[:,3],[2,8])
        for t in (old,dates[6],dates[7],dates[9],dates[10]):
            b,j,s2,n2,x,h2=dupe(local(s,t,k),k)
            for tag,ok in [('грунт',b[:,3]==2),('грунт 2 и 8',np.isin(b[:,3],[2,8])),('последние',b[:,5]==b[:,6])]:
                if tag=='последние' and t in [dates[7],dates[9]]:continue
                low=j[ok]
                rec.append(dict(id=k,series=t,kind=tag,total=len(low),ring=n2,sigma=s2,first=quant(low,.0),
                    q10=quant(low,.1),q50=quant(low,.5),q90=quant(low,.9),deep=np.sum(low<=-1.10),
                    shallow=np.sum(low<=.05),above=np.sum(low>=.15)))
            if t==old:continue
            tr=cKDTree(x[:,:2])
            for rad0 in [.40,.60,1.0]:
                aa=[]
                for i in np.flatnonzero(m):
                    ne=tr.query_ball_point(a[i,:2],rad0)
                    ne=np.array([v for v in ne if x[v,3]==2],int)
                    if len(ne)==0:continue
                    worst=ne[np.argmax(sign*h2[ne])]
                    gap=sign*(h[i]-h2[worst])
                    v=dict(id=k,reference=t,radius=rad0,i=i,cl=int(a[i,3]),neighbours=len(ne),
                         x14=a[i,0],y14=a[i,1],h14=h[i],x2=x[worst,0],y2=x[worst,1],h2=h2[worst],gap=gap)
                    aa.append(v);rows.append(v)
                for tag,sl in [('2',lambda a:a['cl']==2),('2 и 8',lambda a:True)]:
                    gg=np.array([r['gap'] for r in aa if sl(r)])
                    stats.append(dict(id=k,reference=t,radius=rad0,classes=tag,tested=int(m.sum() if tag!='2'else np.sum(a[:,3]==2)),
                         with_neighbour=len(gg),same_sign=np.sum(gg>0),over20=np.sum(gg>.20),gap50=quant(gg,.50),
                         min=quant(gg,0),max=quant(gg,1)))
    out('direction-minmax.csv',stats)
    out('direction-rawlinks.csv',rows)
    out('direction-rings.csv',rec)
if __name__=='__main__':run()
