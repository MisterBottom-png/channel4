"""One-to-one, post-suppression scores; all eligibility tests are additive
at a fixed F1 threshold. A worst independent perturbation of a sum of
three per-family terms is the sum of the three coordinatewise minima.
This tests all 27 neighbors, including simultaneous threshold shifts.
"""
from pathlib import Path
import numpy as np
from numba import njit
from scipy.special import expit
import sys
from panels import read,store,sha,home,Session,validation
from balance5 import catalog,weights,base,quiet
from duet import combine,mix
from family import params
from screen import factors,tensor
from special5 import design
from recheck5 import recheck,recipes
from joint5 import mix_rules,narrow,combine_features
from calfit import presets
from grid import setup,at,ghosts
from decision import cells
from learn import stamp

def operations(learned,option):
    # Reuse profiles. Only adopt combinations present on the same pair.
    rows=[]
    for b in [presets(learned,'glue'),presets(learned,'mix'),factors('gentle')]:
        rows.append(np.pad(b,((0,0),(0,0),(0,4))))
    for group in ('conservative','mid','focus'):
        rules=recipes(group)
        g=np.zeros((len(rules),3,18))
        g[:,:,:7]=rules[:,:,:7]
        g[:,:,14:]=rules[:,:,7:]
        rows.append(g)
    for name in ('select','uniform','accent'):
        rows.append(mix_rules(learned,name))
    if option=='simple':rows=rows[:3]
    if option=='subset':rows=[rows[j] for j in (0,1,3,7)]
    if not option in ['simple','subset','extended']:raise KeyError(option)
    values=narrow(np.concatenate([np.zeros((1,3,18))]+rows))
    # Deduplicate within each instrument, keeping a zero row for control.
    chosen=[]
    for k in range(3):
        q=values[:,k,:]
        ids=np.unique(q,axis=0,return_index=True)[1]
        chosen.append(q[np.sort(ids)])
    n=max(map(len,chosen))
    return np.stack([np.pad(a,((0,n-len(a)),(0,0)),mode='edge') for a in chosen],axis=1),[len(a) for a in chosen]

def under(data,weak):
    y,n,h,q,e=np.moveaxis(data.astype('f8'),-1,0)
    macro=2*h/np.maximum(y+n,1.)
    # Order inner constraints by expected selectivity; all are checked.
    tests=[
        (173./3)-(n[6]-h[6]-e[6]),2*h[3]-.6573*(y[3]+n[3]),(36./3)-e[6],
        2*h[2]-.85*(y[2]+n[2]),macro[0]-.93,macro[1]-.90,
        122./3-n[3]+h[3],h[3]-.4*y[3],1./3-e[0],-e[1],20./3-e[2],
        44./3-e[3],3./3-e[4],124./3-e[5]]
    for vec in (h[2,1]-.7938*n[2,1],h[2,1]-.75*y[2,1],weak-69.):
        g=np.zeros_like(tests[0])
        g[1]=vec
        tests.append(g)
    return np.stack(tests,axis=-1)

def eliminate(m,span,width):
    ok=np.zeros(m.shape[:2],dtype=bool)
    for k,h in enumerate(width):
        ok[k,:h*span]=True
        ok[k,::span]=False;ok[k,span-1::span]=False
    # Positive margins can only decrease as other coordinates are removed.
    for step in range(8):
        if not ok.any(1).all():break
        old=ok.copy()
        top=np.stack([m[k,o].max(0) for k,o in enumerate(ok)])
        for k in range(3):
            ok[k]&=np.all(m[k]+top.sum(0)-top[k]>=-1.e-8,axis=-1)
        if np.array_equal(ok,old):break
    return [np.flatnonzero(row) for row in ok]

@njit(cache=True)
def pick(m,edge,points,a,b,c):
    winner=np.full(5,-1.e12)
    where=np.zeros((5,3),dtype=np.int32)
    count=np.zeros(5,dtype=np.int64)
    sb=np.empty((m.shape[-1],2),dtype=np.float64)
    for j in b:
        for i in a:
            for d in range(len(sb)):
                sb[d,0]=m[0,i,d]+m[1,j,d]
                sb[d,1]=edge[0,i,d]+edge[1,j,d]
            for k in c:
                good=True
                for d in range(len(sb)):
                    if sb[d,0]+m[2,k,d]<-1.e-8:
                        good=False;break
                if not good:continue
                risk=0.;hard=0
                for d in range(len(sb)):
                    gap=sb[d,1]+edge[2,k,d]
                    if gap<-1.e-8:
                        risk+=min(-gap,16.)*(70. if d==4 or d==5 else 1.)
                        hard+=1
                v=points[0,i]+points[1,j]+points[2,k]
                quiet=m[1,j,16]
                active=sb[0,0]+m[2,k,0]
                dense=sb[1,0]+m[2,k,1]
                for h in range(5):
                    if h==0:score=v-risk*1.6-2.6*hard+min(17.,active)*.38+min(22.,dense)*.34
                    elif h==1:score=quiet+.0005*v
                    elif h==2:score=active+.0005*v
                    elif h==3:
                        if hard:continue
                        score=v
                    else:score=dense+.0005*v
                    count[h]+=1
                    if score>winner[h]:
                        winner[h]=score
                        where[h,0]=i;where[h,1]=j;where[h,2]=k
    return count,winner,where

def decide(banks,choices,width,values,gh,wh,cuts):
    data=np.concatenate(values,axis=2).astype('i4')
    hits=np.concatenate(gh);hp=np.concatenate(wh)
    span=len(cuts)
    m=under(data,hits)
    coords=eliminate(m,span,width)
    low=np.minimum.reduce([m,np.roll(m,1,axis=1),np.roll(m,-1,axis=1)])
    y,n,t,s,e=np.moveaxis(data.astype('f8'),-1,0)
    gain=(2*t/np.maximum(y+n,1.))
    # Tie-break on recall, independently protecting false-alarm caps.
    score=(gain[0]+gain[1])*10.+(2*t[2]-.85*(y[2]+n[2]))*.22
    score+=(2*t[3]-.6573*(y[3]+n[3]))*.41+t[3]*.16+t[6]*.048
    score+=.05*s[3]+s[6]*.012-.46*e[6]-.17*(n[6]-t[6]-e[6])-.3*e[5]
    score+=.08*t[9]-.19*(n[9]-t[9])
    score[1]+=hits*.84+hp*.014
    count,rank,where=pick(m,low,score,*coords)
    out={}
    for h,label in enumerate(['gate','maximum','fewest','stable','density']):
        if count[h]==0:continue
        ix=where[h].astype(int)
        at0=ix//span;at1=ix%span
        q=np.arange(3)
        sets=at(banks,data,ix)
        dense=sets['density-check']
        comb=m[0,ix[0]-1:ix[0]+2,None,None]+m[1,None,ix[1]-1:ix[1]+2,None]+m[2,None,None,ix[2]-1:ix[2]+2]
        assert comb.shape[:3]==(3,3,3)
        failures=comb<-1e-8
        robust=int((~failures.any(-1)).sum())
        assert not failures[1,1,1].any() and (h!=3 or robust==27)
        total=m[q,ix].sum(0)
        out[label]=dict(feasible=int(count[h]),value=float(rank[h]),score=float(rank[h]),sets=sets,
            choices=at0.tolist(),selected=cuts[at1,q].tolist(),rule=choices[at0,q].tolist(),ghost=int(hits[ix[1]]),
            empty=round(36-total[2]),extra=round(173-total[0]),excess=round(122-total[6]),dense=dense['micro'],
            wire=int(hp[ix[1]]),robust=robust,margin=total.tolist(),lower=comb.min((0,1,2)).tolist())
    return dict(results=out,counts=count.tolist(),sizes=list(map(len,coords)),profiles=width)

def probe(root,banks,states,choices,width,tag,key,origin,cost):
    source=root/(tag+'-'+key+'-observed.json')
    code=stamp(['horizon.py','conditional.py','ensemble.py','screen.py','family.py','balance5.py','equalize.py','duet.py','margin.py'])
    digest={};data=[]
    for b,(z,keys) in zip(banks,states,strict=True):
        projected=[z+np.einsum('ijk,kj->ik',keys,r) for r in choices]
        digest[b.name]=[sha(a.tobytes()) for a in projected]
        data.append(projected)
    store(source,dict(models=origin,digest=digest,coefficients=choices.tolist(),steps=100,code=code))
    for b in banks:
        if not hasattr(b,'args'):setup(b.annotate())
    cuts=np.repeat(np.arange(1,100,dtype='f8')[:,None]/100,3,axis=1).astype('f4').astype('f8')
    table=[];gh=[];wh=[]
    for predictions in zip(*data):
        probs=[expit(z) for z in predictions]
        d=cells(banks,probs,cuts)
        table.append(d)
        gh.append(ghosts(banks[6],probs[6],cuts,d[6]))
        wh.append(ghosts(banks[-1],probs[9],cuts,d[9]))
    result=decide(banks,choices,width,table,gh,wh,cuts)
    result.update(prediction=sha(source.read_bytes()),targets={b.name:b.target for b in banks},estimate=cost,
           code=stamp(['grid.py','margin.py','study5.py','../percussion/decision.py']))
    assert code==stamp(code)
    store(root/(tag+'-'+key+'.json'),result)
    print(key,cost,result['counts'],result['sizes'],flush=True)
    for which,row in result['results'].items():
        v=list(row['sets'].values())
        print(key,which,*[round(100*z,2) for z in [v[0]['macro'],v[1]['macro'],v[2]['micro'],row['dense']]],
              row['ghost'],row['empty'],row['extra'],row['excess'],row['robust'],'/27',row['wire'],flush=True)

def pilot(root,cache,parents,tag,experts,option):
    panels=[Session(root,cache,key) for key in validation]
    for name in parents:
        nets,alpha,origin,total=combine(root,catalog[name],weights[name],'smooth')
        state=[design(b,nets,alpha) for b in panels]
        reg=root/('risk1-'+name+'-cal.json')
        cal=read(reg)
        assert cal['origin']=={**origin,'names':list(origin['names'])}
        ops,width=operations(cal,option)
        for kind in experts:
           if kind=='none':
               inputs=[(z,cues) for z,cues,x in state]
               cost=total+112
               proof=origin
               choices=ops[:,:,:14].copy()
               limits=width
               assert option=='simple'
           else:
               source=name+'-'+kind+'-special'
               path=root/(source+'.json')
               head=read(path)
               assert head['origin']==cal['origin']
               n=6+sum(len(mix(row)) for row in nets)+12+46+36+len(bytes.fromhex(head['raw']))
               cost=88+4*((n+2)//3)
               inputs=[(z,combine_features(z,cues,x,head)) for z,cues,x in state]
               proof={**origin,'expert':source,'digest':sha(path.read_bytes()),'calibration':sha(reg.read_bytes()),
                      'context':stamp(['recheck5.py','special5.py','calfit.py','joint5.py','margin.py'])}
               choices=ops;limits=width
           assert cost<=10000
           probe(root,panels,inputs,choices,limits,tag,name+'_'+kind,proof,cost)
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    pilot(root,cache,sys.argv[6:],sys.argv[3],sys.argv[4].split(','),sys.argv[5])
