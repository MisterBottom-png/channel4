"""One final joint read-out on the FIXED two compressed hidden layers.
The teacher and fitted residuals are development-time only. Inference
requires the original int4 / int8 format, no additional parameters."""
from pathlib import Path
import numpy as np
from scipy.special import expit
from scipy.optimize import minimize
import sys
from panels import read,store,sha,home,Session,train,validation,F
from balance5 import catalog,weights,base,quiet
from duet import pilot,combine
from equalize import levels
from nibbles import decode
from local import layers,quantized
from evidence import menu
from family import params
from learn import stamp

def get(data,teacher):
    w,s,z,t=decode(data)
    raw=bytes.fromhex(data['equalize'])
    gain=levels[[(raw[j//4]>>(2*(j%4)))&3 for j in range(len(w))]]
    w*=gain[:,None]
    (wf,bf,_),(zf,tf,_)=layers(teacher)
    return w,s,z,t,wf,bf,zf,tf
def prepare(b,nets,ref):
    # Bounded deterministic sample. Exposure is identical for all variants.
    n=len(b.x)
    take=np.unique(np.r_[np.linspace(0,n-1,min(n,5600)).round().astype(int),
                    np.flatnonzero(b.weak[:,1])])
    refpk=[];activations=[]
    for data,values in zip(nets,ref):
        w,s,z,t,wf,bf,zf,tf=values
        x=menu(b.x[take],b.patch[take],np.asarray(data['columns'])).astype('f8')
        activations.append(np.tanh(x@w+s))
        refpk.append(np.tanh(x@wf+bf)@zf+tf)
    actual=b.y[take]
    real=b.one[take]
    low=b.weak[take]
    clear=np.repeat(b.none[take,None],3,1)
    wrong=b.d[take]>.0500001
    other=(b.d[take].min(1)[:,None]<.026)&wrong
    crowded=b.combo[take,None]&real
    return (np.column_stack(activations),np.mean(refpk,axis=0),actual,real,low,wrong,clear,other,crowded)
def ridge(x,y,mu,weight):
    rms=weight.mean()
    U=x.T*weight
    a=U@x
    b=U@y
    reg=len(x)*.0025*rms
    return np.linalg.solve(a+np.eye(len(a))*reg,b+reg*mu)
def correct(features,initial,target,mass,l2):
    # Constrained variation around a frozen quantization-aware fit.
    # Bounded scores on this training population limit leverage of a
    # very wrong high-energy event. Never use development margins here.
    base=features@initial
    w=mass/mass.sum()
    def f(t):
        logit=base+features@t
        loss=(np.logaddexp(0.,logit)-logit*target)@w
        diff=expit(logit)-target
        return float(loss+.5*l2*(t@t)),features.T@(diff*w)+l2*t
    r=minimize(f,np.zeros_like(initial),jac=True,method='L-BFGS-B',
         options={'ftol':1.e-13,'gtol':1.e-8,'maxiter':160})
    assert r.success,r.message
    return initial+r.x
def calibrate(data,mu,variant):
    feat,teacher,y,real,ghost,wrong,clear,other,both=data
    p=expit(teacher)
    x=np.ascontiguousarray(np.column_stack([feat,np.ones(len(y))]))
    beta=np.zeros_like(mu)
    for k in range(3):
        q=p[:,k]
        weight=.10+q*(1-q)
        col=mu[:,k]
        if variant=='teacher':
            beta[:,k]=ridge(x,teacher[:,k],col,weight)
            continue
        if variant=='challenge':
            cover=1.+1.2*other[:,k]+1.5*clear[:,k]+9.*ghost[:,k]+.75*both[:,k]
            reg=.008
        elif variant=='joint':
            cover=1.+.62*other[:,k]+.38*clear[:,k]+3.*ghost[:,k]+.45*both[:,k]
            reg=.014
        elif variant=='robust':
            cover=1.+1.65*other[:,k]+2.7*clear[:,k]+6.*ghost[:,k]+.95*both[:,k]
            reg=.005
        elif variant=='soft':
            cover=1.+1.7*other[:,k]+2.5*clear[:,k]+17.*ghost[:,k]+.55*both[:,k]
            reg=.006
        else:raise KeyError(variant)
        select=wrong[:,k]|real[:,k]
        truth=q+(y[:,k]-q)*(.83*select)
        mass=cover*(.8+.2*select)
        beta[:,k]=correct(x,col,truth,mass,reg)
    return beta
def write(data,beta):
    # Equal blend, double each branch's requested contribution.
    n=data['width']
    raw=bytes.fromhex(data['weights'])
    rest=raw[:-(3*n+24)]
    _,vec=quantized(beta[:-1]*2.,'i8')
    values=rest+vec+beta[-1].astype('<f4').tobytes()
    assert len(values)==len(raw)
    return values.hex()
def build(root,cache,parents,variations,dest):
    knowledge={}
    code=stamp(['horizon.py','conditional.py','readout.py','family.py','balance5.py','equalize.py','duet.py'])
    for name in parents:
        nets,alpha,origin,total=combine(root,catalog[name],weights[name],'smooth')
        assert total<=10000 and np.all(alpha==.5)
        spec=[get(m,read(root/(m['main']+'-model.json'))) for m in nets]
        knowledge[name]=nets,spec,origin,[]
    meta={}
    for key in train:
        panel=Session(root,cache,key,True)
        for nets,spec,origin,runs in knowledge.values():
            runs.append(prepare(panel,nets,spec))
        meta[key]=panel.digest()
        print(key,flush=True)
    for name,(nets,spec,origin,runs) in knowledge.items():
        data=[np.concatenate(g) for g in zip(*runs)]
        seed=np.vstack([spec[0][2],spec[1][2],spec[0][3]+spec[1][3]])*.5
        for variant in variations:
            beta=calibrate(data,seed,variant)
            # Both hidden networks are constrained to the same fixed
            # geometry as their parents. Replacing only the last layer
            # means that the serialized byte size is unchanged.
            a=nets[0]['width']
            key=variant+'-'+name
            for source,b in zip(nets,[np.vstack([beta[:a],beta[-1]]),beta[a:]]):
                row={k:v for k,v in source.items() if k not in ('error','relative')}
                row.update(weights=write(source,b),method=key,original=origin,sources=meta,code=code)
                store(dest/(row['main']+'-'+key+'.json'),row)
            assert stamp(code)==code
            print(name,variant,round(float(np.linalg.norm(beta-seed)),4),flush=True)

if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    tag,mode=sys.argv[3:5]
    variants=sys.argv[5].split(',')
    if mode=='learn':build(root,cache,sys.argv[6:],variants,root)
    else:
        for name in sys.argv[6:]:
            for variant in variants:
                id=variant+'-'+name
                pilot(root,cache,[name+'_'+variant],tag,int(mode),
                    {name+'_'+variant:catalog[name]},params(base,quiet),None,id)
