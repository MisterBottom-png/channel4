"""One-to-one weak-hit matching and independent operating constraints.
The JS judge is authoritative. This predictor search never sees holdouts.
"""
import numpy as np
from numba import njit
from scipy.special import expit
from panels import validation
from decision import cells,setup,calibrate,reduce,reliability

@njit(cache=True)
def frontier(times,bounds,truth,offsets,end,nodrum,p,strength,cuts,weak,tol=.0500001):
    """Same Fenwick match, insertion direction and tie rule as metrics.mjs.
    Each prefix stores count, sum absolute error, and count of weak matches.
    Assign matches on ALL snare hits before making the weak slice.
    """
    t=np.empty(len(times),np.float64)
    c=np.empty(len(times),np.float64)
    match=np.zeros(len(times)+1,np.int32)
    count=np.zeros(len(times)+1,np.int32)
    cost=np.zeros(len(times)+1,np.float64)
    result=np.zeros((len(cuts),2),np.int64)
    for j in range(len(cuts)):
        w=cuts[j,1]
        for i in range(len(bounds)):
            if nodrum[i]:continue
            lo,hi=bounds[i]
            n=0
            for a in range(lo,hi):
                v=p[a,1]
                if v<w or times[a]>=end[i]:continue
                q=v+.2*strength[a,1]
                if n==0 or times[a]-t[n-1]>=.04:n+=1
                elif q<=c[n-1]:continue
                t[n-1]=times[a]
                c[n-1]=q
            count[:n+1]=0;match[:n+1]=0;cost[:n+1]=0.
            l=0;r=0
            for a in range(offsets[i,1],offsets[i,2]):
                x=truth[a]
                while l<n and t[l]<x-tol:l+=1
                if r<l:r=l
                while r<n and t[r]<=x+tol:r+=1
                for b in range(r-1,l-1,-1):
                    q=b;z=0
                    while q>0:
                        if count[q]>count[z] or (count[q]==count[z] and cost[q]<cost[z]):z=q
                        q-=q&-q
                    m=count[z]+1;e=cost[z]+abs(x-t[b]);h=match[z]+weak[a]
                    q=b+1
                    while q<=n:
                        if m>count[q] or (m==count[q] and e<cost[q]):
                            count[q]=m;cost[q]=e;match[q]=h
                        q+=q&-q
            q=n;z=0
            while q>0:
                if count[q]>count[z] or (count[q]==count[z] and cost[q]<cost[z]):z=q
                q-=q&-q
            result[j,0]+=count[z]
            result[j,1]+=match[z]
    return result

def ghosts(b,p,cuts,counts):
    tags=np.zeros_like(b.args[2],dtype='i4')
    for i,r in enumerate(b.rows):
        a,c=b.args[3][i,1:3]
        for event in r['actors']:
            if event['kind']==1 and event.get('weak'):
                tags[a:c]|=b.args[2][a:c]==event['time']
    if b.name=='stress-dev':assert tags.sum()==684
    v=frontier(*b.args,np.ascontiguousarray(p,dtype='f8'),b.strength,cuts,tags)
    assert np.array_equal(v[:,0],counts[1,:,2])
    return v[:,1]

@njit(cache=True)
def cube(data,hits):
    # This is an operating-point search, not an aggregate acceptance
    # test. Any individual failure makes a release ineligible.
    n=len(hits)
    scores=np.full(7,-1e9)
    choice=np.zeros((7,3),np.int32)
    ok=np.zeros(7,np.int64)
    metrics=np.zeros((7,7),np.float64)
    macro=np.zeros((2,3,n),np.float64)
    for i in range(2):
        for k in range(3):
            for m in range(n):
                y,b,t,_,_=data[i,k,m]
                macro[i,k,m]=2*t/max(1,y+b)
    pooled=np.zeros((7,5),np.float64)
    for j in range(n):
        y,b,t,_,_=data[2,1,j]
        snp=t/max(1,b);snr=t/max(1,y)
        for i in range(n):
            for m in range(n):
                first=(macro[0,0,i]+macro[0,1,j]+macro[0,2,m])/3
                broad=(macro[1,0,i]+macro[1,1,j]+macro[1,2,m])/3
                if first<.845 or broad<.795:continue
                for a in range(7):
                    y=data[a,0,i,0]+data[a,1,j,0]+data[a,2,m,0]
                    calls=data[a,0,i,1]+data[a,1,j,1]+data[a,2,m,1]
                    tp=data[a,0,i,2]+data[a,1,j,2]+data[a,2,m,2]
                    tm=data[a,0,i,3]+data[a,1,j,3]+data[a,2,m,3]
                    neg=data[a,0,i,4]+data[a,1,j,4]+data[a,2,m,4]
                    pooled[a,0]=2*tp/max(1,y+calls)
                    pooled[a,1]=tp/max(1,y)
                    pooled[a,2]=calls-tp
                    pooled[a,3]=neg
                    pooled[a,4]=2*tm/max(1,y+calls)
                kit=pooled[2,0]
                dense=pooled[3,0]
                missed=pooled[3,2]
                empty=pooled[6,3]
                extra=pooled[6,2]-empty
                ghost=hits[j]
                base=first>=.93 and broad>=.9 and kit>=.85 and snp>=.7938 and snr>=.75 and pooled[3,1]>=.40
                residual=pooled[0,3]<=1 and pooled[1,3]<=0 and pooled[2,3]<=20 and pooled[3,3]<=44 and pooled[4,3]<=3 and pooled[5,3]<=124
                floors=base and residual
                clean=empty<=36 and extra<=173
                density=dense>=.6573 and missed<=122
                quiet=ghost>=69
                # Also preserve the previous negative panel constraints.
                complete=floors and clean and density and quiet
                damage=max(0.,(.93-first)*8)+max(0.,(.90-broad)*7)+max(0.,(.85-kit)*6)
                damage+=max(0.,(.7938-snp)*2)+max(0.,(.75-snr)*2)+max(0.,.40-pooled[3,1])
                damage+=.008*max(0.,pooled[0,3]-1)+.008*pooled[1,3]+.004*max(0.,pooled[2,3]-20)
                damage+=.002*max(0.,pooled[3,3]-44)+.005*max(0.,pooled[4,3]-3)+.0009*max(0.,pooled[5,3]-124)
                dn=max(0.,.6573-dense)*2.1
                fp=max(0.,missed-122)*.00165
                bg=max(0.,empty-36)*.0033
                active=max(0.,extra-173)*.00108
                weak=max(0.,69-ghost)*.00235
                mix=pooled[6,0]
                quality=.11*(first+broad)+.14*kit+.22*dense+.15*mix+.05*(snp+snr)+.06*pooled[3,4]+.035*pooled[6,4]
                quality+=.00081*ghost-.00035*empty-.00009*extra-.00008*missed-.00020*pooled[5,3]
                score=quality-damage-dn-fp-bg-active-weak-1.6*max(dn,fp,bg,active,weak)
                for k in range(7):
                    if k==0:valid=complete;value=quality
                    elif k==1:valid=floors and clean and density;value=ghost+.33*quality
                    elif k==2:valid=floors and clean and missed<=122;value=dense+1.e-5*quality
                    elif k==3:valid=floors and clean;value=score
                    elif k==4:valid=floors and quiet;value=score
                    elif k==5:valid=floors;value=score
                    else:valid=True;value=score
                    if valid:
                        ok[k]+=1
                        if value>scores[k]:
                            scores[k]=value
                            choice[k,0]=i;choice[k,1]=j;choice[k,2]=m
                            metrics[k,0]=ghost;metrics[k,1]=empty;metrics[k,2]=extra
                            metrics[k,3]=dense;metrics[k,4]=missed;metrics[k,5]=quality;metrics[k,6]=score
    return ok,scores,choice,metrics

def at(banks,data,ix):
    return {b.name:reduce(d[np.arange(3),ix,:],b) for d,b in zip(data,banks)}

def compare(banks,scores,levels=75,platt=False):
    assert [b.name for b in banks]==validation
    curve=calibrate(scores[7],banks[7].y) if platt else np.array([[1.,0.]]*3)
    p=[expit(z*curve[:,0]+curve[:,1]) for z in scores]
    cuts=np.repeat(np.r_[.005,np.arange(1,levels)/levels,.995][:,None],3,1).astype('f4').astype('f8')
    data=cells(banks,p,cuts)
    hits=ghosts(banks[6],p[6],cuts,data[6])
    hp=ghosts(banks[-1],p[-1],cuts,data[-1])
    ok,values,choices,metrics=cube(np.array(data[:7],dtype='i4'),hits)
    record={}
    for k,name in enumerate(['gate','maximum','dense','both','weak','floor','balanced']):
        if ok[k]==0:continue
        ix=choices[k]
        m=metrics[k]
        record[name]=dict(feasible=int(ok[k]),value=float(values[k]),ghost=int(m[0]),
            empty=int(m[1]),extra=int(m[2]),dense=float(m[3]),excess=int(m[4]),quality=float(m[5]),score=float(m[6]),
            selected=cuts[ix,np.arange(3)].tolist(),wire=int(hp[ix[1]]),sets=at(banks,data,ix))
    reliability_report=[reliability(b.y,y) for b,y in zip(banks,p)]
    return dict(curve=curve.tolist(),reliability=reliability_report,results=record,
         cuts=cuts[:,0].tolist(),ghost=hits.tolist(),intervention=hp.tolist(),
         curves={b.name:d.tolist() for b,d in zip(banks,data)})
