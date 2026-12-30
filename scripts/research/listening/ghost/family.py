"""Calibrate by family. A small global set of predeclared logit
corrections, no per-source decision. Decompose the operating frontier by
class because suppression and event pairing are independent by family.
"""
from pathlib import Path
import numpy as np
from scipy.special import expit
import sys
from conditional import features,clamp
from panels import read,store,sha,home,Session,validation,mapped
from grid import setup,at,ghosts,cube
from decision import cells
from learn import stamp
from study5 import show

# bed, tail, competing family, contextual recovery, sustained cue,
# local strength, competing confidence margin
untouched=(0.,0.,0.,0.,0.,0.,0.)
core=(1.25,.4,.4,0.,0.,0.,0.)
general=[
    untouched,core,(.5,.4,.2,0.,0.,0.,0.),(.85,.18,0.,0.,0.,0.,.9),
    (.3,.2,.6,0.,0.,0.,.55),(1.6,.68,0.,0.,0.,0.,0.),
    (.24,0.,0.,0.,0.,0.,0.)]
strike=[
    (0.,0.,0.,2.6,0.,0.,0.),
    (1.25,.4,.4,2.4,0.,0.,0.),
    (.6,.25,.5,2.8,0.,0.,.55),
    (1.,.2,.9,3.55,.18,.18,.95),
    (.75,.15,.25,3.45,0.,.3,1.3),
    (1.35,.55,.42,4.2,.35,0.,0.),
    (1.1,.22,1.,2.8,0.,0.,.9)]
def tie(b,z):
    t=features(b,z)
    prior=np.minimum(1.,t['available']*1.3)
    lift=t['below']*t['alone']*prior
    other=t['rival']
    side=clamp(2*(other-expit(z)+.18))
    return np.stack([-t['bed'][:,None]+0*z,-t['ring'][:,None]+0*z,-other,
        lift[:,None]+0*z,-(t['ring']*(1-t['weight']))[:,None]+0*z,
        -t['weight'][:,None]+0*z,-side],axis=1)
def params(general,strike):
    assert len(general)==len(strike)
    return np.array([[a,b,a] for a,b in zip(general,strike)],dtype='<f4').astype('f8')
def assemble(root,cache,banks,id,tag,transforms):
    src=root/(id+'-i8-observed.json')
    s=read(src)
    raw=mapped(cache/(id+'-i8.raw'),s['digest'],(-1,3),'<f8')
    observed=[]
    for b in banks:
        r=s['raw'][b.name]
        assert r['source']==b.source and r['patch']==b.patchkey
        z=raw[r['offset']:r['offset']+r['length']]
        assert sha(z.tobytes())==r['digest']
        keys=tie(b,z)
        logits=[z+np.einsum('ijk,kj->ik',keys,r) for r in transforms]
        observed.append(logits)
    path=root/(tag+'-'+id+'-scores.json')
    store(path,dict(model=sha(src.read_bytes()),code=stamp(['conditional.py','family.py']),
              transforms=transforms.tolist(),scores={b.name:[sha(z.tobytes()) for z in v] for b,v in zip(banks,observed)}))
    return s['binary'],sha(path.read_bytes()),observed

def select(banks,id,count,transforms,observed,total):
    cuts=np.repeat(np.arange(1,count,dtype='f8')[:,None]/count,3,axis=1).astype('f4').astype('f8')
    panels=[];ghost=[];wire=[]
    for logits in zip(*observed):
        p=[expit(z) for z in logits]
        data=cells(banks,p,cuts)
        panels.append(data)
        ghost.append(ghosts(banks[6],p[6],cuts,data[6]))
        wire.append(ghosts(banks[-1],p[-1],cuts,data[-1]))
    data=np.concatenate(panels,axis=2).astype('i4')
    hits=np.concatenate(ghost)
    hp=np.concatenate(wire)
    options=np.repeat(transforms,len(cuts),axis=0)
    scope=np.tile(cuts,(len(transforms),1))
    ok,values,choices,metrics=cube(data[:7],hits)
    record={}
    for k,name in enumerate(['gate','maximum','dense','both','weak','floor','balanced']):
        if ok[k]==0:continue
        ix=choices[k]
        m=metrics[k]
        record[name]=dict(feasible=int(ok[k]),value=float(values[k]),ghost=int(m[0]),
            empty=int(m[1]),extra=int(m[2]),dense=float(m[3]),excess=int(m[4]),quality=float(m[5]),score=float(m[6]),
            selected=scope[ix,np.arange(3)].tolist(),wire=int(hp[ix[1]]),sets=at(banks,data,ix),
            rule=options[ix,np.arange(3)].tolist(),choices=(ix//len(cuts)).tolist())
    result=dict(results=record,estimate=total,steps=count)
    show(id,'profile',result,total)
    return result

def run(root,cache,parents,tag,transforms,count):
    banks=[Session(root,cache,k) for k in validation]
    for id in parents:
        size,digest,observed=assemble(root,cache,banks,id,tag,transforms)
        total=88+4*((size+85+2)//3)
        for b in banks:
            if not hasattr(b,'args'):setup(b.annotate())
        table=select(banks,id,count,transforms,observed,total)
        table.update(prediction=digest,targets={b.name:b.target for b in banks},code=stamp(
            ['family.py','conditional.py','grid.py','../percussion/decision.py']))
        store(root/(tag+'-'+id+'.json'),table)

if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    run(root,cache,sys.argv[5:],sys.argv[3],params(general,strike),int(sys.argv[4]))
