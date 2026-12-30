"""Two additional apertures for matched contacts. Only contrast-train
enters a fit. The independent cello and kit retain their validation role."""
from pathlib import Path
import hashlib
import numpy as np
from local import F,here,read,sha

class Contrast:
    def __init__(self,dir,cache,training):
        self.name=key='contrast-train' if training else 'contrast-dev'
        meta=dir/(key+'.json')
        labels=dir/(key+'-target.json')
        self.meta=m=read(meta)
        expected='train' if training else 'validation'
        seed,n=(163317,432) if training else (168147,144)
        assert m['name']==key and m['width']==F and m['fold']==expected
        assert m['stock']==sha((dir.parent/'stock'/'inventory.json').read_bytes())
        assert all(sha((here/path).read_bytes())==d for path,d in m['code'].items())
        self.source=sha(meta.read_bytes())
        self.target=sha(labels.read_bytes())
        t=read(labels)
        assert t['source']==self.source and t['fold']==expected
        self.rows=t['labels']
        assert len(t['labels'])==len(m['rows'])==2*n
        raw=cache/(key+'.f32')
        with raw.open('rb') as f:assert hashlib.file_digest(f,'sha256').hexdigest()==m['digest']
        a=np.memmap(raw,mode='r',dtype='<f4').reshape(-1,F+1)
        self.x=a[:,1:]
        self.times=a[:,0].astype('f8')/200
        self.d=np.full((len(a),3),np.inf,dtype='f8')
        self.ghost=np.zeros(len(a),bool)
        self.low=np.zeros_like(self.d,dtype=bool)
        self.none=np.zeros(len(a),bool)
        self.bounds=[]
        self.pairs=[]
        self.sets=np.zeros((n,3),int)
        p=0
        for i,(r,b) in enumerate(zip(self.rows,m['rows'],strict=True)):
            assert b['seed']==r['seed']==seed+i//2 and p==b['offset']
            lo=p
            p+=b['n']
            self.bounds.append([lo,p])
            assert bool(i%2)==r['take']
            assert r['kit'] in (['rusty','unruly'] if training else ['gogodze'])
            times=self.times[lo:p]
            if not r['truth']:self.none[lo:p]=True
            for actor in r['actors']:
                k=actor['kind']
                if k>=3:continue
                dist=np.abs(times-actor['time'])
                self.d[lo:p,k]=np.minimum(self.d[lo:p,k],dist)
                if actor['level']<=.15:self.low[lo:p,k]|=dist<.023
                if k==1 and actor.get('weak'):self.ghost[lo:p]|=dist<.023
            k=r['target']
            if i%2==0:
                assert all(a!=k for a,_ in r['truth'])
                continue
            assert self.rows[i-1]['actors']==r['actors'][:len(self.rows[i-1]['actors'])]
            assert self.rows[i-1]['target']==k
            pre,z=self.bounds[-2]
            # Each positive proposal competes with the closest candidate
            # around the corresponding position on the unmodified mixture.
            for c,at in r['truth']:
                if c!=k:continue
                self.sets[i//2,0]+=1
                u,v=np.abs(self.times[pre:z]-at),np.abs(times-at)
                if not len(v) or v.min()>=.023:continue
                self.sets[i//2,1]+=1
                if not len(u) or u.min()>=.036:continue
                self.sets[i//2,2]+=1
                self.pairs.append([pre+u.argmin(),lo+v.argmin(),k])
        assert p==len(a)==m['count'] and np.isfinite(self.x).all()
        self.pairs=np.asarray(self.pairs,dtype='i8')
        self.y=(self.d<.023).astype('f4')
        self.combo=(self.d<.035).sum(1)>1
        a,b,k=self.pairs.T
        assert (self.y[a,k]==0).all() and (self.y[b,k]==1).all()
