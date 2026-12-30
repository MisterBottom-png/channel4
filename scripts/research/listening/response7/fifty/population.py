"""Dev-only score cache and labels for a conservative tail screen.
The labels never enter a network. Neither stored scores nor annotations
are accessible to browser inference. All candidates use the T6 clock.
"""
from pathlib import Path
import numpy as np
import sys,time,os
from lab50 import panel,dev,features,sha,read,write,LOCK,cuts,predict,here
from joint import apply_joint

def signals(b):
    frame=b.frames
    protected=b.p>=cuts-.010001
    # Candidate neighborhoods in clip order. The 10k gap between clips
    # prevents any particular hit influencing a neighboring recording.
    time=frame.astype('i8')
    count=len(time)
    for start,stop in b.bounds:
        if start:time[start:stop]+=time[start-1]+10000
    assert (np.diff(time)>0).all()
    g=np.vstack((np.zeros((1,3),'i4'),np.cumsum(protected,axis=0,dtype='i4')))
    contacts=g[np.searchsorted(time,time+15)]-g[np.searchsorted(time,time-14)]
    clear=contacts==0
    alone=protected&(contacts==1)
    nearby=np.full((count,3),False)
    good=np.zeros_like(nearby)
    quiet=np.zeros_like(nearby)
    trio=np.zeros_like(nearby)
    bass=np.zeros(count,dtype=bool)
    avoid=np.zeros(count,dtype=bool)
    both=np.zeros_like(nearby)
    for (a,e),row in zip(b.bounds,b.rows,strict=True):
        t=b.times[a:e]
        absent=not row['truth']
        if absent:avoid[a:e]=True
        marker=np.full(e-a,.0500001)
        weak=set()
        for event in row.get('actors',[]):
            distance=np.abs(t-event['time'])
            if event['kind']==1 and event.get('weak'):weak.add(event['time'])
            more=distance<marker
            marker[more]=distance[more]
            bass[a:e][more]=event.get('family')=='bass' or (not event.get('family') and event['kind']==5)
        for k,pos in row['truth']:
            other=any(v!=k and abs(s-pos)<=.0500001 for v,s in row['truth'])
            delta=np.abs(t-pos)
            within=delta<=.0500001
            nearby[a:e,k]|=within
            if (protected[a:e,k]&within).any():continue
            local=delta<=.0250001
            good[a:e,k]|=local
            if other:both[a:e,k]|=local
            if k==1 and pos in weak:quiet[a:e,k]|=local
            if row.get('mask')==7 and row.get('added') and pos==row['added'][k]['time']:trio[a:e,k]|=local
    return dict(p=np.ascontiguousarray(b.p),clock=time,clear=clear,alone=alone,near=nearby,
               good=good,quiet=quiet,trio=trio,bass=bass,empty=avoid,both=both,
               source=np.full(count,dev.index(b.name),'i1'))

def population(paths,names):
    paths=list(map(Path,paths))
    folder=paths[3]
    stage=folder/'development'
    stage.mkdir(exist_ok=True,mode=0o700)
    origin=stage/'labels'
    init=not origin.with_suffix('.json').is_file()
    if not init:source=read(origin.with_suffix('.json'))
    names=[p for p in names if not (stage/(Path(p).name+'.json')).exists()]
    assert len({Path(p).name for p in names})==len(names)
    nets={p:read(folder/(p+'.json')) for p in names}
    if not names and not init:raise ValueError('No new heads')
    code={n:sha((here/n).read_bytes()) for n in ('population.py','lab50.py','joint.py')}
    if not init:
        assert source['code']==code and source['baseline']==LOCK and source['order']==dev
        assert source['file']==sha(origin.with_suffix('.npz').read_bytes())
    columns=sorted(set(q for u in nets.values() for q in u['columns']))
    if any(n.get('temporal') for n in nets.values()):columns=sorted(set(columns+list(range(681,993))))
    positions=np.array([i if i in columns else -1 for i in range(996)])
    if columns:positions[columns]=np.arange(len(columns))
    rows=[]
    meta={}
    by={p:[] for p in names}
    clock=0
    now=time.monotonic()
    for key in dev:
        b=panel(*paths[:3],key)
        assert not b.training
        meta[key]=dict(n=b.n,digests=b.digest)
        if init:
            s=signals(b)
            s['clock']+=clock
            clock=s['clock'][-1]+10000
            rows.append(s)
        else:assert meta[key]==source['inputs'][key]
        if columns:
            x=features(b,columns)
            for path,net in nets.items():
                target=x[:,positions[net['columns']]]
                if 'k' in net:
                    pred=predict(net,target,b.p[:,net['k']])[:,None]
                else:
                    tmp=x[:,positions[681:993]] if net['temporal'] else None
                    pred=apply_joint(net,target,b.p,tmp)
                assert np.isfinite(pred).all()
                by[path].append(pred)
        print(key,b.n,round(time.monotonic()-now,3),flush=True)
    if init:
        all_={k:np.concatenate([s[k] for s in rows]) for k in rows[0]}
        assert all_['p'].shape==(188607,3) and np.all(np.diff(all_['clock'])>0)
        dst=origin.with_suffix('.npz')
        with dst.open('xb') as f:np.savez(f,**all_)
        for key in ('clear','alone','good','quiet','trio'):
            print(key,all_[key].sum(0).tolist())
        write(origin.with_suffix('.json'),dict(baseline=LOCK,order=dev,code=code,inputs=meta,file=sha(dst.read_bytes())))
    for path in names:
        ident=Path(path).name
        dst=stage/(ident+'.f64')
        pred=np.concatenate(by[path]).astype('<f8')
        assert len(pred)==188607
        with dst.open('xb') as f:pred.tofile(f)
        net=nets[path]
        write(stage/(ident+'.json'),dict(code=code,baseline=LOCK,inputs=meta,width=pred.shape[1],path=path,
             net=net['digest'],file=sha(dst.read_bytes()),order=dev))
        print(ident,net['bytes'],flush=True)
if __name__=='__main__':
    os.umask(0o077)
    population(sys.argv[1:5],sys.argv[5:])
