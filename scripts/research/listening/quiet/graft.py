"""One-head timing controls. Start from exactly the same development fit.
New input weights are initialized to zero. First verify the added columns
cannot change the initial output. All observations already exist in fields.ts.
"""
from pathlib import Path
import sys,shlex
import numpy as np
import torch
from local import here,sha,store,matrices,infer
import grade,distinguish,classroom

def spare(tag):
    # Compare pre-onset and 60-140 ms post-onset activity symmetrically.
    # No extra inputs from the central 2 windows already used by the head.
    variants={
        'none':[],
        'tone':[20,21,24,28,31,33],
        'hiss':[2,3,7,10,11,15,19],
        'floor':[4,5,6,7,18,19,27],
        'body':[0,1,4,8,9,12,13],
        'stay':[20,21,22,23,26,27],
        'mask':[12,13,14,15,26,27],
        'change':[0,1,2,3,16,17,18],
    }
    if tag=='amount':return np.r_[313:319,343:349]
    if tag=='rise':return np.r_[313:319,355:361]
    if tag=='short':return np.r_[137:149]
    if tag=='tail':return np.r_[239:251]
    if tag=='ring':return np.r_[273:285]
    return np.array([a+j for a in (137,239) for j in variants[tag]],dtype=int)

def upgrade(data,tag,focus):
    old,digest,slots,center,scale,z,y,teacher,pair,origin=data
    assert old['activation']=='tanh' and old['hidden']==[28] and 'profile' not in old
    earlier=old['inputs']
    inputs=np.sort(np.r_[earlier,spare(tag)])
    assert len(np.unique(inputs))==len(inputs)<=249
    j=np.searchsorted(inputs,earlier)
    (w,b),(q,c)=list(matrices(old['weights'],len(earlier),[28]))
    enlarged=np.zeros((len(inputs),28))
    enlarged[j]=w
    net=dict(old,inputs=inputs.tolist(),weights=np.r_[enlarged.ravel(),b,q.ravel(),c].tolist())
    subset=slots[-1][0].x
    assert np.max(np.abs(infer(subset,old,'f32')-infer(subset,net,'f32')))<1.e-10
    expanded=np.concatenate([b.x[np.ix_(idx,inputs)] for b,x,idx,_,_ in slots],axis=0)
    mu=expanded.mean(0,dtype='f8')
    sd=expanded.std(0,dtype='f8').clip(.14)
    assert np.allclose(mu[j],center,atol=1.e-12) and np.allclose(sd[j],scale,atol=1.e-12)
    values=torch.from_numpy(np.ascontiguousarray(((expanded-mu)/sd).astype('f4')))
    initial=[torch.tensor(t,dtype=torch.float32) for t in (enlarged*sd[:,None],b+mu@enlarged,q,c)]
    weighted=classroom.focus(slots,teacher.numpy(),focus)
    return net,digest,weighted,mu,sd,values,y,teacher,pair,initial

def run(root,cache,group,commands):
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    fixed=distinguish.sources(root,cache)
    ids=[];previous=None
    for cmd in commands:
        tag,allocation,task=cmd.split(' ',2)
        key=shlex.split(task)[1]
        if key!=previous:
            previous=key
            data=distinguish.prepare(root,fixed,key)
        def record(path,result):
            result['graft']=cmd
            for n in ('classroom.py','graft.py'):result['code'][n]=sha((here/n).read_bytes())
            assert grade.envelope(bytes(115+28*(len(result['inputs'])+11)))[2]<=10000
            store(path,result)
        prior=distinguish.store
        try:
            distinguish.store=record
            trial=upgrade(data,tag,float(allocation))
            ids.append(distinguish.optimize(task,trial,root))
            del trial
        finally:distinguish.store=prior
    del data,fixed
    sys.argv=['grade.py',str(root),str(cache),group+'-dev',*ids]
    grade.main()

if __name__=='__main__':run(Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3],sys.argv[4:])
