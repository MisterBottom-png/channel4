"""Event-level competing proposals. Training-only pairwise loss.

Keep foreground/background pairs and add hard class-specific impostors
from a different instant in the *same* training trial. The latter are
separated from all true hits of the class. Select one supported proposal
per actual attack. No timing cue, neighboring model or extra class prior
is needed for inference.
"""
from pathlib import Path
import numpy as np
import torch
import sys,shlex
from local import here,store,sha
import distinguish,graft,grade

def contest(slots):
    bank={k:[] for k in ['all','snare','quiet','masked']}
    offset=0
    for b,x,ix,w,p in slots:
        assert b.name.endswith('-train')
        if b.name in ['stress-train','density-train','contrast-train']:
            for (lo,hi),row in zip(b.bounds,b.rows,strict=True):
                i,j=np.searchsorted(ix,[lo,hi])
                times=b.times[ix[i:j]]
                for k,at in row['truth']:
                    dt=np.abs(times-at)
                    valid=np.flatnonzero(dt<.023)
                    if not len(valid):continue
                    positive=(p[valid+i,k]+.022)*np.exp(-.5*((times[valid]-at-.003)/.018)**2)
                    target=i+valid[positive.argmax()]
                    # Ignore borderline timing. Include drum-like sources that
                    # the original classifier often misattributes.
                    penalty=np.abs(times-at)
                    confuser=np.flatnonzero((b.d[ix[i:j],k]>.054)&(penalty<.55))
                    if not len(confuser):continue
                    before=i+confuser[p[i+confuser,k].argmax()]
                    if p[before,k]<.003:continue
                    assert b.y[ix[target],k]==1 and b.y[ix[before],k]==0
                    pair=[offset+before,offset+target,k]
                    bank['all'].append(pair)
                    if k==1:bank['snare'].append(pair)
                    if b.low[ix[target],k] or b.ghost[ix[target]]:bank['quiet'].append(pair)
                    if b.d[ix[before]].min()<=.023:bank['masked'].append(pair)
        offset+=len(ix)
    return {k:torch.tensor(group,dtype=torch.int64) for k,group in bank.items()}

def run(root,cache,group,commands):
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    fixed=distinguish.sources(root,cache)
    ids=[];previous=None;trial=None
    for cmd in commands:
        tag,allocation,kind,task=cmd.split(' ',3)
        key=shlex.split(task)[1]
        spec=(key,tag,allocation)
        if previous!=spec:
            if trial is not None:del trial
            previous=spec
            trial=list(graft.upgrade(distinguish.prepare(root,fixed,key),tag,float(allocation)))
            options=contest(trial[2])
            pairs=trial[8]
            print('pairs',len(pairs),{k:len(v) for k,v in options.items()},flush=True)
        if kind=='fixed':trial[8]=pairs
        else:trial[8]=torch.cat([pairs,*(options[t] for t in kind.split(','))])
        def record(path,result):
            result['contest']=cmd
            result['trainingPairs']=len(trial[8])
            for n in ('classroom.py','graft.py','contest.py'):result['code'][n]=sha((here/n).read_bytes())
            assert grade.envelope(bytes(115+28*(len(result['inputs'])+11)))[2]<=10000
            store(path,result)
        prior=distinguish.store
        try:
            distinguish.store=record
            ids.append(distinguish.optimize(task,trial,root))
        finally:distinguish.store=prior
    del trial,fixed
    sys.argv=['grade.py',str(root),str(cache),group+'-dev',*ids]
    grade.main()

if __name__=='__main__':run(Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3],sys.argv[4:])
