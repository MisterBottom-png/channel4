"""Без подгонки ни направления, ни траектории на втором годе."""
from way import *
def repeat():
    rows=[];d=dt('transit')
    for y in years:
        for sid in 'NS':
            m=smooth(area(sid,y))
            for r in d:
                if r['year']!='2019'or r['model']!='дуга'or not r['length']: continue
                k=r['id']
                if (sid=='N')!=nside(k):continue
                c=loc[k]+[float(r['east']),float(r['north'])]
                opt=[tuple(float(r[kk]) for kk in ['R','bend','begin'])]
                p,b=families(c,float(r['face']),opt)
                n=np.searchsorted(run,float(r['length'])-.001)
                pack,h,dist=route_data(m,p[:,:n+1],b[:,:n+1])
                a=dict(id=k,year=y,target=r['target'],length=r['length'],rise=h[0,-1]-h[0,8],
                       worst_m=run[np.argmax(pack['score'][0])],**{kk:w[0,-1] for kk,w in pack.items()})
                if y==2019:assert abs(a['score']-float(r['score']))<.002,(k,a)
                rows.append(a)
    out('way-copy.csv',rows)
    for y in years:
        for s in [N,L,S,['M3']]:
            c=[r for r in rows if r['id']in s and y==r['year']]
            print(y,s[0],np.round(np.quantile([r['score']for r in c],[0,.5,1]),3),max(r['gap']for r in c))
if __name__=='__main__':repeat()
