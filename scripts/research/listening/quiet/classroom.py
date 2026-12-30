"""Cross-architecture self-distillation on *training inputs alone*.
Compact int8 student, no second network in its wire. Compare an individual
teacher, a pool, and a hard-label control with the same sampler and seed.
"""
from pathlib import Path
import numpy as np
from scipy.special import expit
import sys,shlex
import torch
from local import read,store,sha,here,infer,base
import fit,grade,distinguish

# Before selecting a model, define two views of a reliable target. A teacher
# can be strong on negatives while a different one is strong on density.
ALL=('body','rise3','minusmask','timeGrip','crispBody2','swappedLoop')
def train_only(root,key):
    path=root/(key+'-net.json')
    net=read(path)
    assert 'profile' not in net and 'skip' not in net
    assert all(sha((here/n).read_bytes())==d for n,d in net['code'].items())
    assert all(n.endswith('-train') for n in net['sources'])
    return sha(path.read_bytes()),net

def teachers(root,data,keys):
    slots=data[2]
    models=[train_only(root,k) for k in keys]
    ensemble=[]
    for b,x,ix,w,p in slots:
        assert b.name.endswith('-train')
        # The older timbre detectors use the same calibration labels for the
        # final sigmoid. Do not query their calibrations or any holdout here.
        signals=np.stack([expit(infer(b.x[ix],model,'f32')) for _,model in models])
        average=signals.mean(0)
        pessimistic=signals.min(0)
        trimmed=np.sort(signals,axis=0)[1:-1].mean(0) if len(keys)>2 else average
        ensemble.append(np.stack([average,trimmed,pessimistic,p]))
    return np.concatenate(ensemble,axis=1),dict(zip(keys,[d for d,_ in models],strict=True))

def focus(slots,batch,peak):
    if not peak:return slots
    # Allocate some of each positive weight to the best-supported proposal
    # rather than asking a masked contact to label every nearby change.
    output=[];at=0
    for b,x,ix,w,p in slots:
        teacher=batch[at:at+len(ix)]
        at+=len(ix)
        q=w.copy()
        for row,(lo,hi) in zip(b.rows,b.bounds,strict=True):
            i,j=np.searchsorted(ix,[lo,hi])
            times=b.times[ix[i:j]]
            for k,t in row['truth']:
                g=np.flatnonzero(np.abs(times-t)<.023)+i
                if len(g)<2:continue
                preference=np.sqrt(teacher[g,k]+.023)*np.exp(-.5*((b.times[ix[g]]-t-.003)/.014)**2)
                q[g,k]*=(1-peak)+peak*preference/preference.mean()
        output.append((b,x,ix,q,p))
    return output

def fit_all(root,cache,group,commands):
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    fixed=distinguish.sources(root,cache)
    ids=[];previous=None
    for cmd in commands:
        mode,allocation,task=cmd.split(' ',2)
        parent=shlex.split(task)[1]
        if previous!=parent:
            previous=parent
            data=distinguish.prepare(root,fixed,parent)
            targets,sources=teachers(root,data,ALL)
        mean,trimmed,low,single=targets
        if mode=='mean':target=mean
        elif mode=='trim':target=trimmed
        elif mode=='safe':target=.7*trimmed+.3*low
        elif mode=='single':target=single
        else:raise ValueError(mode)
        train=list(data)
        train[2]=focus(train[2],target,float(allocation))
        train[7]=torch.from_numpy(target.astype('f4'))
        def record(path,result):
            result['classroom']=cmd
            result['teachers']=sources
            result['code']['classroom.py']=sha((here/'classroom.py').read_bytes())
            store(path,result)
        prior=distinguish.store,distinguish.base
        try:
            distinguish.store=record
            # This experiment supplies a soft target on every training set.
            distinguish.base=[entry[0].name for entry in train[2]]
            ids.append(distinguish.optimize(task,train,root))
        finally:distinguish.store,distinguish.base=prior
    del fixed,data,train
    sys.argv=['grade.py',str(root),str(cache),group+'-dev',*ids]
    grade.main()

if __name__=='__main__':fit_all(Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3],sys.argv[4:])
