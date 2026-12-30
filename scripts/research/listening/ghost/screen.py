"""Paired budget with competing-onset and self-support evidence.
Bank pairing and continuous modifiers are fixed for the full input.
No tags are read until after scores are sealed.
"""
from pathlib import Path
import numpy as np
from scipy.special import expit
import sys
from panels import read,store,sha,home,Session,validation
from balance5 import base,quiet,catalog,weights
from duet import combine
from equalize import logits
from horizon import augmented
from family import params
from ensemble import search
from grid import setup,ghosts
from decision import cells
from learn import stamp
from study5 import show

bare=params(base,quiet)
identity=(0.,)*7
def tensor(values):
    return np.asarray(values,'<f4').astype('f8')
# Factor controls use the same seven coordinates as the unmodified
# model, with the indicated change in every profile on each axis.
def factors(code):
    if code.startswith('factor'):
        kind=int(code[6:])
        t=np.zeros((len(bare),3,14))
        t[:,:,:7]=bare
        if kind>=0:
            t[:,:,7+kind]=[
              [0.,1.4,0.],[0.,1.65,0.],[1.6,2.,1.6],[.6,.6,.6],
              [1.,1.,1.],[.72,.72,.72],[.9,.9,.9]][kind]
        return tensor(t)
    extra=[
       ((0,0,0,0,0,0,0),(0,0,0,0,0,0,0)),
       ((0,0,1.4,0,.7,0,0),(1.6,.5,1.8,0,.7,0,0)),
       ((0,0,.65,.34,0,.44,0),(.7,1.6,.88,.4,0,.35,0)),
       ((0,0,0,.64,.65,0,0),(1.95,1.2,0,.48,.72,0,0)),
       ((0,0,1.,0,0,0,.98),(.8,2.1,2.5,0,.8,0,1.56)),
       ((0,0,0,0,.9,.53,.9),(0,1.8,1.65,0,1.,.75,.95)),
       ((0,0,1.55,0,.42,.3,.9),(1.05,1.,1.,.5,.66,.42,.75))]
    if code=='gentle':
        left=[5,5,1,1,0,3,4];right=[3,3,0,2,1,5,3];top=[4,4,0,2,5,1,4]
    elif code=='lift':
        left=[1,2,3,5,0,2,5];right=[0,1,1,1,3,4,2];top=[1,2,3,5,0,2,5]
        extra=[(a,(b[0]+1.4,b[1]+.65,*b[2:])) for a,b in extra]
    elif code=='normal':
        left=list(range(7));right=left;top=left
    else:raise KeyError(code)
    return tensor([[base[l]+a,quiet[s]+b,base[h]+a] for (a,b),l,s,h in zip(extra,left,right,top)])

def evaluate(root,banks,states,choices,tag,model,origin,count,estimate):
    source=root/(tag+'-'+model+'-observed.json')
    code=stamp(['horizon.py','conditional.py','ensemble.py','screen.py','family.py','balance5.py','equalize.py','duet.py'])
    digest={}
    data=[]
    for b,(z,keys) in zip(banks,states,strict=True):
        projected=[z+np.einsum('ijk,kj->ik',keys,r) for r in choices]
        digest[b.name]=[sha(a.tobytes()) for a in projected]
        data.append(projected)
    store(source,dict(models=origin,digest=digest,coefficients=choices.tolist(),steps=count,code=code))
    for b in banks:
        if not hasattr(b,'args'):setup(b.annotate())
    cuts=np.repeat(np.arange(1,count,dtype='f8')[:,None]/count,3,axis=1).astype('f4').astype('f8')
    table=[];gh=[];wh=[]
    for predictions in zip(*data):
        probs=[expit(z) for z in predictions]
        d=cells(banks,probs,cuts)
        table.append(d)
        gh.append(ghosts(banks[6],probs[6],cuts,d[6]))
        wh.append(ghosts(banks[-1],probs[-1],cuts,d[-1]))
    a=search(banks,choices,table,gh,wh,cuts,model)
    show(model,'search',a,estimate)
    a.update(prediction=sha(source.read_bytes()),targets={b.name:b.target for b in banks},estimate=estimate,
       code=stamp(['grid.py','study5.py','../percussion/decision.py']))
    assert code==stamp(code)
    store(root/(tag+'-'+model+'.json'),a)

def pilot(root,cache,models,tag,count,recipes):
    banks=[Session(root,cache,k) for k in validation]
    predictions={}
    for key in models:
        controls=catalog[key]
        fits,alpha,origin,total=combine(root,controls,weights[key],'smooth')
        total+=112 # twenty-one additional full precision coefficients
        if total>10000:
            print(key,'over budget, skipped',total,flush=True)
            continue
        for k,m in zip(controls,fits):
            if k not in predictions:predictions[k]=[logits(b,m) for b in banks]
        parts=[]
        for panel,a,b in zip(banks,*(predictions[k] for k in controls)):
            z=a*alpha+b*(1.-alpha)
            parts.append((z,augmented(panel,z,a,b)))
        for k in recipes:
            evaluate(root,banks,parts,factors(k),tag,key+'_'+k,origin,count,total)

if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    pilot(root,cache,sys.argv[6:],sys.argv[3],int(sys.argv[4]),sys.argv[5].split(','))
