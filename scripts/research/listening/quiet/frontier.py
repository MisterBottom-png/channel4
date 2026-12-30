"""Development-only analysis of excess calls including positive trials.
Threshold assignment does not use a model's test scores or any metadata.
"""
from pathlib import Path
import numpy as np
from scipy.special import expit
import argparse
from local import read,store,sha,here,infer,priorprob,previous
import grade,second
from decision import cells,reduce,calibrate,reliability

def pr(sets,probs,resolution=100):
    cuts=np.repeat(np.r_[.001,.002,.005,np.arange(1,resolution)/resolution,.995][:,None],3,1)
    cuts=cuts.astype('f4').astype('f8')
    data=cells(sets,probs,cuts)
    return cuts,data

def derive(sets,cuts,data,base):
    # Seven panels, three families. Compare the total number of unmatched
    # predictions at identical duration as well as explicitly empty trials.
    # Work in slices so the full threshold cube never lives in memory.
    first,broad,kit,dense,noise,strings,stress=data
    guard=np.asarray([np.asarray(base[b.name]['counts']).sum(0) for b in sets])
    room=guard[:,1]-guard[:,2]
    budget=guard[:,4]
    macro=lambda a:2*a[:,:,2]/np.maximum(1,a[:,:,0]+a[:,:,1])
    topa,topb=macro(first),macro(broad)
    # A value below this bound cannot contribute to any admissible macro.
    choices=[]
    for k in range(3):
        a,b=topa[k],topb[k]
        other=[j for j in range(3) if j!=k]
        mask=(a+topa[other].max(1).sum()>=3*.918)&(b+topb[other].max(1).sum()>=3*.884)
        mask&=(kit[k,:,4]<=32)&(dense[k,:,4]<=65)&(strings[k,:,4]<=130)
        if k==1:
            y,n,t,s,f=kit[k].T
            mask&=(t>=.66*y)&(t>=.64*n)
        if not mask.any():mask=cuts[:,k]>.10
        choices.append(np.where(mask)[0])
    zz=0
    best=None
    valid=0
    strict=0
    bestloose=None
    limit=84000//(len(choices[1])*len(choices[2]))
    for pos in range(0,len(choices[0]),max(1,limit)):
        h0=choices[0][pos:pos+max(1,limit)]
        i,j,k=h0[:,None,None],choices[1][None,:,None],choices[2][None,None,:]
        def pool(x):return x[0,i]+x[1,j]+x[2,k]
        def counts(d):
            y,n,t,s,f=d.transpose(2,0,1)
            den=np.maximum(1,pool(y+n))
            return 2*pool(t)/den,2*pool(s)/den,pool(t)/np.maximum(1,pool(y)),pool(n-t),pool(f)
        a,b=pool(topa)/3,pool(topb)/3
        f,fs,r,u,n=counts(kit)
        g,gs,rg,v,o=counts(dense)
        e,es,re,w,p=counts(stress)
        st=pool(strings[:,:,4])
        neg=pool(noise[:,:,4])
        olderr=pool(first[:,:,1]-first[:,:,2])
        broaderr=pool(broad[:,:,1]-broad[:,:,2])
        oldfalse=pool(first[:,:,4])
        broadfalse=pool(broad[:,:,4])
        sn=kit[1,j,:]
        sp=sn[...,2]/np.maximum(1,sn[...,1])
        sr=sn[...,2]/np.maximum(1,sn[...,0])
        sd=dense[1,j,:]
        sf=2*sd[...,2]/np.maximum(1,sd[...,0]+sd[...,1])
        stress1=stress[1,j,:]
        sc=2*stress1[...,2]/np.maximum(1,stress1[...,0]+stress1[...,1])
        good=(a>=.93)&(b>=.90)&(f>=.85)&(rg>=.40)&(g>=.50)
        limits=(n<=budget[2])&(o<=budget[3])&(neg<=budget[4])&(st<=budget[5])&(p<=budget[6])
        empty=(oldfalse<=budget[0])&(broadfalse<=budget[1])
        clean=(u<=room[2])&(v<=room[3])&(w<=room[6])&(olderr<=room[0])&(broaderr<=room[1])
        strong=good&limits&empty&clean
        valid+=int((good&limits).sum())
        strict+=int(strong.sum())
        zz+=int(good.size)
        low=lambda x:np.maximum(0,x)
        utility=(.34*f+.18*g+.14*e+.055*fs+.03*gs+.03*es+.12*sr+.12*sp+.04*sf+.04*sc
                  +.04*(a+b)+.05*rg+.025*re-.0009*n-.00035*o-.00038*st-.00018*p-.0015*neg)
        utility-=.35*low(.86-sp)+.28*low(.87-sr)+1.2*low(.86-f)+.7*low(.935-a)+.55*low(.905-b)
        cost=(3*low(.93-a)+3*low(.90-b)+3*low(.85-f)+1.25*low(.40-rg)+low(.50-g)
              +.003*low(n-budget[2])+.001*low(o-budget[3])+.004*low(neg-budget[4])
              +.001*low(st-budget[5])+.0006*low(p-budget[6]))
        obj=utility-cost
        penalty=(.00065*low(olderr-room[0])+.0008*low(broaderr-room[1])+.001*low(u-room[2])
              +.0005*low(v-room[3])+.0002*low(w-room[6])+.001*low(oldfalse-budget[0])+.001*low(broadfalse-budget[1]))
        def improve(prior,score,required,core):
            z=score+4*required+4*core
            idx=np.unravel_index(z.argmax(),z.shape)
            if prior is not None and prior[0]>=z[idx]:return prior
            indexes=[h0[idx[0]],choices[1][idx[1]],choices[2][idx[2]]]
            return float(z[idx]),dict(ok=bool((good&limits)[idx]),extra=bool(strong[idx]),score=float(score[idx]),
                cuts=cuts[indexes,np.arange(3)].tolist(),
                sets={q.name:reduce(d[np.arange(3),indexes,:],q) for d,q in zip(data,sets)})
        best=improve(best,obj-penalty,strong,good&limits)
        bestloose=improve(bestloose,obj,good&limits,good&limits)
    return dict(search=zz,admissible=valid,noMoreFP=strict,strict=best[1],relaxed=bestloose[1])

def assess(a):
    root,cache=a.root,a.cache
    allsets=grade.load(root,cache)
    banks=allsets[:-1]
    ref=read(root/'audit.json')
    names=['local.py','fit.py','second.py','grade.py','frontier.py','../percussion/decision.py']
    records=dict(inputs={t.name:[t.source,t.target] for t in allsets},models={},
        protocol=sha((here/'PROTOCOL.md').read_bytes()),resolution=a.resolution,
        code={f:sha((here/f).read_bytes()) for f in names})
    for key in a.keys:
        path=root/(key+'-net.json')
        net=read(path)
        assert all(sha((here/f).read_bytes())==d for f,d in net['code'].items())
        context='skip' in net
        pack=second.pack if context else grade.pack
        z=[second.predict(b,net) if context else infer(b.x,net) for b in allsets]
        for branch in a.scaling.split(','):
            assert branch in ['natural','platt']
            scale=calibrate(z[-1],allsets[-1].y) if branch=='platt' else np.array([[1.,0.]]*3)
            probs=[expit(t*scale[:,0]+scale[:,1]) for t in z[:-1]]
            cuts,data=pr(banks,probs,a.resolution)
            d=derive(banks,cuts,data,ref['sets'])
            for mode in ('strict','relaxed'):
                result=d.pop(mode)
                result['curve']=scale.tolist()
                wire,n,m=pack(net,result)
                result.update(encoding='i8',bytes=n,json=m,sha=wire['digest'],source=sha(path.read_bytes()),
                    reliability={b.name:reliability(b.y,p) for b,p in zip(banks,probs)})
                choice=key+'-i8-'+branch+mode
                records['models'][choice]=result
                grade.display(choice+('+' if result['extra'] else '-'),result)
            for mode in ('strict','relaxed'):records['models'][key+'-i8-'+branch+mode].update(d)
            if a.curves:
                records['models'][key+'-i8-'+branch+'strict'].update(grid=cuts[:,0].tolist(),pr=[x.tolist() for x in data])
    store(root/(a.output+'.json'),records)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('root',type=Path)
    p.add_argument('cache',type=Path)
    p.add_argument('output')
    p.add_argument('keys',nargs='+')
    p.add_argument('--scaling',default='platt')
    p.add_argument('--curves',action='store_true')
    p.add_argument('--resolution',type=int,default=100)
    assess(p.parse_args())
