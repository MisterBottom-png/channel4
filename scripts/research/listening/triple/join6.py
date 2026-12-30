"""Accelerated implementation of choose6 with the same calibrated
panel counts, ordered objective, ties and all 27 original checks. No
assumption that a particular drum is the bottleneck. Add a stricter
view with no net losses of any individual panel's triple matches.
"""
from pathlib import Path
import numpy as np
from numba import njit
import sys
from choose6 import labels,leader,threshold
from collection6 import home,store,sha,locked
from measure6 import ALL,ABSENT,CLEAN,HIT,OVER

@njit(cache=True)
def pick(a0,a1,a2,v0,v1,v2,guard0,guard1,guard2,limits):
    best=np.full((5,12),-1.e12)
    where=np.full((5,3),-1)
    safe=0
    for g,low in enumerate(v0):
        for j in range(len(v1)):
            # Iterate pairs in reverse index order so that equal sort
            # keys within a group use the last operation as before.
            j0=len(v1)-1-j
            mid=v1[j0]
            m0=min(low[0],mid[0]);m1=min(low[1],mid[1])
            m2=min(low[10],mid[10]);m3=min(low[2],mid[2])
            for i in range(len(v2)-1,-1,-1):
                good=True
                for l in range(len(limits)):
                    if a1[j0,l]+a2[i,l]-limits[l]+a0[g,l]<-1.e-10:
                        good=False
                        break
                if not good:continue
                safe+=1
                hi=v2[i]
                level=min(guard0[g],guard1[j0],guard2[i])
                weak=min(m0,hi[0]);true=min(m1,hi[1])
                for check in range(5):
                    if check==1 and g or check>=2 and level<check-1:continue
                    winner=best[check]
                    if weak<winner[0] or weak==winner[0] and true<winner[1]:continue
                    rank=(weak,true,min(m2,hi[10]),min(m3,hi[2]),low[9]+mid[9]+hi[9],
                      low[0]+mid[0]+hi[0],low[1]+mid[1]+hi[1],-low[4]-mid[4]-hi[4],
                      -low[5],low[3]+mid[3]+hi[3],low[6]+mid[6]+hi[6],-1. if g else 0.)
                    wins=False
                    for k in range(12):
                        if rank[k]!=winner[k]:
                            wins=rank[k]>winner[k]
                            break
                    if wins:
                        where[check,0]=g;where[check,1]=j0;where[check,2]=i
                        for k in range(12):winner[k]=rank[k]
    return best,where,safe

views=['selected','withoutKick','conservative','bothKits','allOverlaps']
def guard(rec):
    v=rec['value'][:,0]
    ok=((v[:,:,HIT]>=v[0,:,HIT]).all(1)&
            (v[:,10:,ABSENT]<=v[0,10:,ABSENT]).all(1)&
            (v[:,10:,CLEAN]>=v[0,10:,CLEAN]).all(1))
    kits=ok&(v[:,10:,ALL]>=v[0,10:,ALL]).all(1)
    over=kits&(v[:,:,OVER]>=v[0,:,OVER]).all(1)
    return ok.astype('i8')+kits+over

def join(banks):
    refs=list(leader(banks))
    assert refs
    refs=[pair for i,pair in enumerate(refs) if i==0 or pair[1]!=0]
    lower={k:u['classes'][0] for k,u in banks.items() if 0 in u['classes']}
    lo=[lower[k] for k,_ in refs]
    guards={k:guard(rec) for k,rec in lower.items()}
    active=np.array([guards[k][j] for k,j in refs])
    def low(field):return np.stack([lower[k][field][j] for k,j in refs])
    combinations={}
    for name,p in banks.items():
        if 1 not in p['classes']:continue
        a,b=p['classes'][1],p['classes'][2]
        r,idx,n=pick(low('ok'),a['ok'],b['ok'],low('stats'),a['stats'],b['stats'],
                active,guard(a),guard(b),threshold)
        assert np.min(idx)>=0
        record=dict(safe=int(n),options=len(refs)*len(a['value'])*len(b['value']))
        summary=[]
        for key,row,(t,j,k) in zip(views,r,idx,strict=True):
            group,g=refs[t]
            u=lo[t]
            which=[g,int(j),int(k)]
            stats=[item['stats'][z].tolist() for item,z in zip([u,a,b],which)]
            record[key]=dict(banks=[group,name],decision=which,rank=row.tolist(),
              point=[item['tags'][z].tolist() for item,z in zip([u,a,b],which)],stats=stats)
            summary.append('/'.join(str(int(s[0])) for s in stats)+'+'+str(int(stats[0][5]))+' '+str(int(row[4])))
        print(name,n,' '.join(summary),flush=True)
        combinations[name]=record
    return combinations

if __name__=='__main__':
    root,folder,dest=map(Path,sys.argv[1:4])
    mode=sys.argv[4]
    data=labels(root,folder,sys.argv[5:],mode)
    tables=join(data)
    picked={k:max((r[k] for r in tables.values()),key=lambda r:r['rank']) for k in views}
    for key,v in picked.items():print(key,*v['banks'],v['decision'],np.asarray(v['stats'])[:,0].tolist(),v['rank'][8])
    store(dest,dict(lock=locked,algorithm=sha((home/'choose6.py').read_bytes()),executor=sha((home/'join6.py').read_bytes()),
        mode=mode,sources={k:v['source'] for k,v in data.items()},reports=tables,chosen=picked))
