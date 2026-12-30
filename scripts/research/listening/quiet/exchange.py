"""Additional same-seed training pairs. The unaltered and VCSL swaps
are separate experiments. All synthesis partners are in training.
"""
from pathlib import Path
import numpy as np
import hashlib,sys,shlex
import torch
from local import F,read,sha,store,here
import distinguish,grade

class Extra:
    def __init__(self,dir,cache,name):
        assert name in ('exchange-train','repeat-train')
        self.name=name
        meta=dir/(name+'.json')
        labels=dir/(name+'-target.json')
        self.meta=m=read(meta)
        assert m['name']==name and m['width']==F and m['fold']=='train'
        assert m['digests']['new']==sha((dir.parent/'material'/'inventory.json').read_bytes())
        assert m['digests']['extended']==sha((dir.parent/'stock'/'inventory.json').read_bytes())
        assert all(sha((here/n).read_bytes())==d for n,d in m['code'].items())
        self.source=sha(meta.read_bytes())
        self.target=sha(labels.read_bytes())
        t=read(labels)
        assert t['source']==self.source and t['fold']=='train'
        self.rows=t['labels']
        assert len(t['labels'])==len(m['rows'])==2148
        raw=cache/(name+'.f32')
        with raw.open('rb') as f:assert hashlib.file_digest(f,'sha256').hexdigest()==m['digest']
        a=np.memmap(raw,mode='r',dtype='<f4').reshape(-1,F+1)
        self.x=a[:,1:]
        self.times=a[:,0].astype('f8')/200
        self.d=np.full((len(a),3),np.inf,dtype='f8')
        self.ghost=np.zeros(len(a),bool)
        self.low=np.zeros_like(self.d,dtype=bool)
        self.none=np.zeros(len(a),bool)
        self.weights=np.zeros_like(self.d,dtype='f4')
        self.bounds=[]
        p=0
        for i,(r,b) in enumerate(zip(self.rows,m['rows'],strict=True)):
            assert b['seed']==r['seed'] and p==b['offset']
            lo=p
            p+=b['n']
            self.bounds.append([lo,p])
            assert r['kit'] in ('rusty','unruly')
            times=self.times[lo:p]
            if not r['truth']:self.none[lo:p]=True
            for actor in r['actors']:
                k=actor['kind']
                if k>=3:continue
                dist=np.abs(times-actor['time'])
                self.d[lo:p,k]=np.minimum(self.d[lo:p,k],dist)
                if actor['level']<=.15:self.low[lo:p,k]|=dist<.023
                if k==1 and actor.get('weak'):self.ghost[lo:p]|=dist<.023
            # Close examples already occur in room-train. Reduce the weight
            # for these to avoid giving the repeated label undue influence.
            self.weights[lo:p]={'room':.9,'matched':.5,'ongoing':.1}[r['group']]
        assert p==len(a)==m['count'] and np.isfinite(self.x).all()
        self.y=(self.d<.023).astype('f4')
        self.combo=(self.d<.035).sum(1)>1

def material(root,cache,key,amount):
    assert key in ('repeat','exchange')
    b=Extra(root/'features',cache,key+'-train')
    return b,b.weights*amount

def run(root,cache,group,commands):
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    fixed=distinguish.sources(root,cache)
    ids=[]
    previous=None
    for cmd in commands:
        mode,amount,task=cmd.split(' ',2)
        parent=shlex.split(task)[1]
        k=(mode,amount,parent)
        if previous!=k:
            previous=k
            data=distinguish.prepare(root,[*fixed,material(root,cache,mode,float(amount))],parent)
        def record(path,result):
            result['exchange']=cmd
            result['code']['exchange.py']=sha((here/'exchange.py').read_bytes())
            store(path,result)
        # Reuse the same optimizer, with the extra training manifest in the
        # provenance. It cannot reach the diagnostic or reserve partitions.
        prior=distinguish.store
        try:
            distinguish.store=record
            ids.append(distinguish.optimize(task,data,root))
        finally:distinguish.store=prior
    del fixed,data
    sys.argv=['grade.py',str(root),str(cache),group+'-dev',*ids]
    grade.main()

if __name__=='__main__':run(Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3],sys.argv[4:])
