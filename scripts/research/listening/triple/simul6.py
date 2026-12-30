"""Apply the registered score order with joint development timing guards.

One low branch can dominate another in every rank column but still fail
an operating-point or same-timestamp constraint. Check feasibility before
keeping it. Compare the bypass against the original exhaustive join.
"""
from pathlib import Path
import sys
import numpy as np
from numba import njit
from choose6 import labels,threshold
from collection6 import home,locked,sha,store
from join6 import guard
from slots6 import recover,grids

@njit(cache=True)
def observed(a,b,c,exact):
    out=np.zeros((2,8),np.int64)
    for d in (0,1):
        for i in range(len(exact)):
            x=a[d,i];y=b[d,i];z=c[d,i]
            if x and y and z:
                out[d,0]+=1
                same=abs(x)==abs(y) and abs(y)==abs(z)
                if same:out[d,1]+=1
                if x>0 and y>0 and z>0:out[d,2]+=1
                if exact[i]:
                    out[d,3]+=1
                    if same:out[d,4]+=1
            if exact[i]:
                if x:out[d,5]+=1
                if y:out[d,6]+=1
                if z:out[d,7]+=1
    return out

@njit(cache=True)
def pick(q0,q1,q2,v0,v1,v2,t0,t1,t2,ids,exact,limits):
    floor=observed(t0[0],t1[0],t2[0],exact)
    best=np.full((2,12),-1.e12)
    where=np.full((2,3),-1)
    inspected=np.zeros(2,dtype=np.int64)
    # The first four entries are independent of the low branch for
    # these particular tables. A numerical assertion checks the bound.
    # No assumption is made about *which* class limits overlap.
    for j in range(len(v1)-1,-1,-1):
        s=v1[j]
        for i in range(len(v2)-1,-1,-1):
            c=v2[i]
            weak=min(s[0],c[0])
            if weak<best[1,0]:continue
            clean=min(s[1],c[1])
            kit=min(s[10],c[10]);wide=min(s[2],c[2])
            for g in ids:
                k=v0[g]
                rank=(weak,clean,kit,wide,k[9]+s[9]+c[9],k[0]+s[0]+c[0],k[1]+s[1]+c[1],
                    -k[4]-s[4]-c[4],-k[5],k[3]+s[3]+c[3],k[6]+s[6]+c[6],-1. if g else 0.)
                # Never skip a better low choice. The remaining low
                # choices all have a lower (or tied) rank for this pair.
                advance=False
                for m in range(12):
                    if rank[m]!=best[1,m]:
                        advance=rank[m]>best[1,m]
                        break
                else:advance=g<where[1,0]
                if not advance:break
                admissible=True
                for m in range(len(limits)):
                    if q1[j,m]+q2[i,m]-limits[m]+q0[g,m]<-1.e-10:
                        admissible=False
                        break
                if not admissible:continue
                for variant in (0,1):
                    better=False
                    for m in range(12):
                        if rank[m]!=best[variant,m]:
                            better=rank[m]>best[variant,m]
                            break
                    else:better=g<where[variant,0]
                    if not better:continue
                    inspected[variant]+=1
                    if variant==1:
                        points=observed(t0[g],t1[j],t2[i],exact)
                        if (points<floor).any():continue
                    where[variant,0]=g;where[variant,1]=j;where[variant,2]=i
                    for m in range(12):best[variant,m]=rank[m]
                if where[1,0]==g and where[1,1]==j and where[1,2]==i:break
    return best,where,inspected

def rows(t):
    return [t[k] for k in ('ok','stats','slots')]

def from_lower(data,names,grid):
    keys=[key+'/'+grid if key+'/'+grid in data else key+'/hold2' for key in names]
    assert grid=='early' or all(s.endswith('/'+grid) for s in keys)
    rows={key:data[key]['classes'][0] for key in keys}
    ref=[(k,i) for j,k in enumerate(keys) for i in range(len(rows[k]['tags'])) if not j or i]
    packet={col:np.stack([rows[k][col][i] for k,i in ref]) for col in ('ok','stats','slots')}
    scores=packet['stats']
    assert np.all(scores[:,9]==0.)
    # In a tie prefer the earliest low operating point as in join6.
    order=np.array(sorted(range(len(ref)),key=lambda i:(-scores[i,0],-scores[i,1],
        scores[i,4],scores[i,5],-scores[i,3],-scores[i,6],int(i!=0))),dtype='i8')
    return ref,packet,order

def leader(data,exact,low,top,timing,upper_only,early=False):
    ref,l,order=low
    group=top+'/early' if early and top+'/early' in data else top+'/'+grids[timing]
    a,b=[data[group]['classes'][k] for k in (1,2)]
    v0,v1,v2=[u['stats'] for u in (l,a,b)]
    for j in (0,1,2,10):
        assert v0[:,j].min()>=min(v1[:,j].max(),v2[:,j].max()),(j,group)
    r,ids,seen=pick(l['ok'],a['ok'],b['ok'],v0,v1,v2,l['slots'],a['slots'],b['slots'],order,exact,threshold)
    assert np.min(ids)>=0
    z={'potential':len(ref)*len(v1)*len(v2),'tested':seen.tolist()}
    for key,grade,(idx,j,i) in zip(('open','protected'),r,ids,strict=True):
        name,g=ref[idx]
        choices=[g,int(j),int(i)]
        classifiers=(data[name]['classes'][0],a,b)
        levels=[c['slots'][h] for c,h in zip(classifiers,choices,strict=True)]
        z[key]=dict(banks=[name,group],decision=choices,rank=grade.tolist(),
            point=[item['tags'][u].tolist() for item,u in zip(classifiers,choices,strict=True)],
            stats=[item['stats'][u].tolist() for item,u in zip(classifiers,choices,strict=True)],
            timing=timing,upperOnly=upper_only,clock=observed(*levels,exact).tolist())
    assert z['open']['rank']>=z['protected']['rank']
    return z

def run(root,cache,dest,sets):
    exact,source,slots,seals=recover(root,cache,sets)
    data=labels(root,root,list(source),'strict')
    assert source=={k:v['source'] for k,v in data.items()}
    for name,value in data.items():
        for k,r in value['classes'].items():
            assert np.all(guard(r)==3)
            r['slots']=slots[name+'/'+str(k)]
            assert len(r['slots'])==len(r['tags'])
    def models(which):return [key.split('/')[0] for key in data if key.endswith('/strict') and which in data[key]['classes']]
    low=models(0);high=models(1)
    assert low and high
    bottom={k:from_lower(data,low,k) for k in grids}
    summary={}
    compare={}
    reports={}
    order=[('plain',0,False),('upper1',1,True),('all1',1,False),('upper2',2,True),('all2',2,False)]
    if any(name.endswith('/early') for name in data):
        order.extend([('earlyUpper',2,True),('earlyAll',2,False)])
        bottom['early']=from_lower(data,low,'early')
    for label,mode,only in order:
        extra=label.startswith('early')
        branch=bottom['early' if extra and not only else grids[0 if only else mode]]
        variants={name:leader(data,exact,branch,name,mode,only,extra) for name in high}
        reports[label]=variants
        for kind,to in [('open',compare),('protected',summary)]:
            v=max((v[kind] for v in variants.values()),key=lambda x:x['rank'])
            to[label]=v
            print(label,kind,*v['banks'],v['decision'],[int(t[0]) for t in v['stats']],
                  v['clock'][0],int(-v['rank'][8]),flush=True)
    by=lambda obj:max(obj.values(),key=lambda x:x['rank'])
    chosen=dict(allOverlaps=by(summary),unfiltered=by(compare))
    # Also retain the best valid choice with each high head on its own
    # to distinguish the effect of training from protection and support.
    leaders={key:max((v[key]['protected'] for v in reports.values()),key=lambda x:x['rank']) for key in high}
    assert chosen['allOverlaps']['rank']==by(leaders)['rank']
    print('protected',chosen['allOverlaps'])
    store(dest,dict(lock=locked,algorithm=sha((home/'choose6.py').read_bytes()),
         combined=sha((home/'simul6.py').read_bytes()),slots=sha((home/'slots6.py').read_bytes()),
         mode='combined',sources=source,inputs=seals,reports=reports,summary=summary,compare=compare,
         leaders=leaders,chosen=chosen))

if __name__=='__main__':run(*map(Path,sys.argv[1:4]),sys.argv[4:])
