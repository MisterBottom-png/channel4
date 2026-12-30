"""Fitted, bounded logit corrections. Supervised fitting uses only
training partitions. Hold the full original classifier and each wire
constant. The operating point stays separate from the training priors."""
from pathlib import Path
import numpy as np
from scipy.special import expit
from scipy.optimize import minimize
import sys
from panels import read,store,sha,home,Session,train,validation
from balance5 import catalog,weights
from duet import combine
from equalize import logits
from horizon import augmented
from screen import evaluate,tensor,factors
from learn import stamp

def design(panel,models,alpha):
    a,b=[logits(panel,m) for m in models]
    z=a*alpha+b*(1.-alpha)
    return z,augmented(panel,z,a,b)
def training(b,models,alpha):
    z,f=design(b,models,alpha)
    data=[]
    for k in range(3):
        true=b.one[:,k]
        missed=b.d[:,k]>.0500001
        # The target is a real onset. Do not assign arbitrary classes
        # to ambiguous neighbors. Every ambiguous test proposal remains
        # eligible in the final event-level evaluation.
        ix=np.flatnonzero((true|missed)&((z[:,k]>-7.5)|(z[:,k]>-11)&b.weak[:,k]))
        opposed=missed[ix]&(b.d[ix].min(1)<.028)
        pair=b.combo[ix]&true[ix]
        columns=[z[ix,k],true[ix],b.none[ix],b.weak[ix,k],b.low[ix,k],opposed,pair]
        g=np.column_stack(columns+[f[ix,:,k]])
        data.append(g)
    return data

def optimize(z,y,mass,x,penalty,prior):
    # Regularized logistic residual. The intercept never enters inference,
    # where a class-specific threshold is estimated on development.
    mean=np.average(x,axis=0,weights=mass)
    v=np.sqrt(np.average((x-mean)**2,axis=0,weights=mass)+.0025)
    w=mass/mass.sum()
    U=np.ascontiguousarray(np.column_stack([np.ones(len(z)),(x-mean)/v]))
    shape=np.maximum(1.e-3,v)
    def objective(t):
        logit=z+U@t
        loss=(np.logaddexp(0.,logit)-logit*y)@w
        diff=t[1:]/shape-prior
        q=float(loss+.5*penalty*(diff@diff))
        grad=U.T@((expit(logit)-y)*w)
        grad[1:]+=penalty*diff/shape
        return q,grad
    bounds=[(-5.,5.)]+[(-4.5*s,4.5*s) for s in shape]
    res=minimize(objective,np.zeros(U.shape[1]),method='L-BFGS-B',jac=True,
       bounds=bounds,options={'ftol':1.e-13,'gtol':1.e-8,'maxiter':160})
    assert res.success and np.isfinite(res.fun),res.message
    return (res.x[1:]/shape).tolist()

def fit(data,amount,weak,duo,rival,negative,prior):
    out=[]
    for k,raw in enumerate(data):
        z,y,none,ghost,low,other,combo=raw[:,:7].T
        x=raw[:,7:]
        mass=(1+(negative-1)*none)*(1+(rival-1)*other)
        mass*=1+(weak-1)*ghost+.32*low+(duo-1)*combo
        out.append(optimize(z,y,mass,x,amount,prior[k]))
    return out

recipes={
    'plain':(.00075,1.,1.,1.,1.),
    'care':(.00045,6.,1.1,1.35,1.4),
    'active':(.0005,8.,1.,2.,1.35),
    'strict':(.0003,15.,1.3,1.6,1.5),
    'conservative':(.0012,12.,1.15,1.75,2.1),
    'shadow':(.00020,10.,1.4,1.7,1.4)}
def learn(root,cache,models,tag,dest):
    knowledge={}
    code=stamp(['horizon.py','conditional.py','calfit.py','family.py','balance5.py','equalize.py','duet.py'])
    for name in models:
        nets,alpha,origin,total=combine(root,catalog[name],weights[name],'smooth')
        assert total+112<=10000
        knowledge[name]=nets,alpha,origin,[]
    meta={}
    for key in train:
        panel=Session(root,cache,key,True)
        for nets,alpha,origin,runs in knowledge.values():
            runs.append(training(panel,nets,alpha))
        meta[key]=panel.digest()
        print(key,flush=True)
    prior=factors('gentle')[0]
    for name,(_,_,origin,runs) in knowledge.items():
        data=[np.concatenate(g) for g in zip(*runs)]
        fitmap={}
        for q,a in recipes.items():
            f=fit(data,*a,prior=prior if q!='plain' else prior*0)
            fitmap[q]=f
            print(name,q,'snare',*np.round(f[1],2),flush=True)
        assert code==stamp(code)
        row=dict(model=name,origin=origin,sources=meta,code=code,settings=recipes,parameters=fitmap,
                 fit=[sha(d.tobytes()) for d in data])
        store(dest/(tag+'-'+name+'-cal.json'),row)

def presets(fitted,family):
    base=factors('gentle')[0]
    coeff={k:tensor(v) for k,v in fitted['parameters'].items()}
    zero=coeff['plain']*0.
    if family=='raw':return tensor([zero]+list(coeff.values()))
    if family=='mix':
        return tensor([base]+[base*.56+c*.44 for c in coeff.values()])
    if family=='side':
        return tensor([base]+[np.column_stack([base[:,:7],c[:,7:]]) for c in coeff.values()])
    if family=='glue':
        return tensor([base]+[base+np.clip(c,-1.25,1.25)*.46 for c in coeff.values()])
    raise KeyError(family)
def test(root,cache,models,tag,count,recipes):
    banks=[Session(root,cache,k) for k in validation]
    for name in models:
        nets,alpha,origin,total=combine(root,catalog[name],weights[name],'smooth')
        path=root/(tag+'-'+name+'-cal.json')
        row=read(path)
        assert row['model']==name and row['origin']=={**origin,'names':list(origin['names'])}
        data=[design(b,nets,alpha) for b in banks]
        for kind in recipes:
            evaluate(root,banks,data,presets(row,kind),tag,name+'_'+kind,origin,count,total+112)
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    tag,mode=sys.argv[3:5]
    if mode=='learn':learn(root,cache,sys.argv[5:],tag,root)
    else:test(root,cache,sys.argv[6:],tag,int(sys.argv[5]),mode.split(','))
