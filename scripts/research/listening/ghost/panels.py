"""Only the explicit training and development folds can be used here.
All predictors see waveform-derived features, never the intervention tags.
"""
from pathlib import Path
import numpy as np
import sys,hashlib
home=Path(__file__).parent
sys.path.insert(0,str(home.parent/'quiet'))
from local import F,read,sha,store,dev,base

train=base+['density-train','stress-train','strings-train','contrast-train','wire-train','exchange-train','repeat-train']
validation=dev+['contrast-dev','wire-dev']
B=13
P=24*B

def mapped(path,digest,shape,dtype='<f4'):
    with path.open('rb') as f:assert hashlib.file_digest(f,'sha256').hexdigest()==digest
    return np.memmap(path,mode='r',dtype=dtype).reshape(shape)

class Session:
    def __init__(self,dir,cache,key,training=False,patch=True):
        if key not in (train if training else validation):raise ValueError('Not in the permitted split')
        self.name=key
        self.training=training
        self.root=dir
        self.cache=cache
        wire=key.startswith('wire-')
        src=dir if wire else dir.parent/'quiet'/'features'
        fp=src/(key+'.json')
        raw=(cache if wire else cache.parent)/(key+'.f32')
        self.source=sha(fp.read_bytes())
        m=self.meta=read(fp)
        assert m['fold']==('train' if training else 'validation')
        assert m['name']==key and m['width']==F
        for n,d in m['code'].items():
            origin=home if wire else home.parent/'quiet'
            assert sha((origin/n).read_bytes())==d,n
        n=m['count']
        a=mapped(raw,m['digest'],(n,F+1))
        self.frames=a[:,0].astype('i4')
        self.times=self.frames.astype('f8')/200
        self.x=a[:,1:]
        self.bounds=np.array([[r['offset'],r['offset']+r['n']] for r in m['rows']],dtype='i8')
        assert np.all(self.bounds[:-1,1]==self.bounds[1:,0]) and self.bounds[0,0]==0 and self.bounds[-1,1]==n
        self.patchkey=None
        if patch:
            f=dir/(key+'-patch.json')
            p=read(f)
            self.patchkey=sha(f.read_bytes())
            assert p['fold']==m['fold'] and p['name']==key and p['width']==P and p['count']==n and p['source']==self.source
            assert all(sha((home/i).read_bytes())==d for i,d in p['code'].items())
            self.patch=mapped(cache/(key+'.patch'),p['digest'],(n,3,8,B))
        if wire:
            assert m['stock']==sha((dir/'stock'/'inventory.json').read_bytes())
            assert len(m['rows'])==(864 if training else 288)
        if training:self.annotate()
    def annotate(self):
        if hasattr(self,'d'):return self
        wire=self.name.startswith('wire-')
        src=self.root if wire else self.root.parent/'quiet'/'features'
        fp=src/(self.name+'-target.json')
        self.target=sha(fp.read_bytes())
        t=read(fp)
        assert t['source']==self.source and t['fold']==self.meta['fold']
        self.rows=t['labels']
        n=len(self.x)
        self.d=np.full((n,3),np.inf,dtype=np.float64)
        self.ghost=np.zeros(n,bool)
        self.low=np.zeros((n,3),bool)
        self.none=np.zeros(n,bool)
        self.combo=np.zeros(n,bool)
        self.weak=np.zeros((n,3),bool)
        self.one=np.zeros((n,3),bool)
        self.take=np.zeros(n,'i1')
        self.importance=np.ones(n,'f4')
        self.hit_count=np.zeros(3,dtype=int)
        self.pairs=[]
        for i,(r,s) in enumerate(zip(self.rows,self.meta['rows'],strict=True)):
            assert s['seed']==r['seed']
            lo,hi=self.bounds[i]
            times=self.times[lo:hi]
            assert (np.diff(times)>0).all() and (times<s['duration']).all()
            if wire:
                assert r['intervention']==['absent','soft','scaled'][i%3]
                assert r['digest']==self.meta['rows'][i-i%3]['digest']
                assert s['seed']==(209137 if self.training else 210151)+i//3
                self.take[lo:hi]=i%3
            if 'group' in r and self.name in ('exchange-train','repeat-train'):
                self.importance[lo:hi]={'room':.9,'matched':.5,'ongoing':.1}[r['group']]
            if not r['truth']:self.none[lo:hi]=True
            for k,at in r['truth']:
                d=np.abs(times-at)
                self.d[lo:hi,k]=np.minimum(self.d[lo:hi,k],d)
                self.hit_count[k]+=1
                if len(d) and d.min()<.023:self.one[lo+d.argmin(),k]=True
            for v in r.get('actors',[]):
                k=v['kind']
                if k>2:continue
                dist=np.abs(times-v['time'])
                near=dist<.023
                if v.get('weak') or v.get('level',10)<=.145:self.low[lo:hi,k]|=near
                if v.get('weak') and k==1:
                    self.ghost[lo:hi]|=near
                    if near.any():self.weak[lo+dist.argmin(),k]=True
                if (wire and i%3>0 and v.get('weak')) or (self.name.startswith('contrast-') and i%2==1 and k==r['target']):
                    j=i-i%(3 if wire else 2)
                    start,end=self.bounds[j]
                    d0=np.abs(self.times[start:end]-v['time'])
                    if len(d0) and d0.min()<.04 and near.any():
                        self.pairs.append([start+d0.argmin(),lo+dist.argmin(),k])
        self.y=(self.d<.023).astype('f4')
        self.combo=(self.d<.035).sum(1)>1
        self.pairs=np.asarray(self.pairs,dtype='i8').reshape(-1,3)
        a,b,k=self.pairs.T
        assert (self.y[a,k]==0).all() and (self.y[b,k]==1).all()
        return self
    def digest(self):
        return dict(observed=self.source,intervention=self.target,patch=self.patchkey)

if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    for key in sys.argv[3:]:
        data=Session(root,cache,key,key in train).annotate()
        print(key,len(data.x),data.hit_count.tolist(),data.one.sum(0),data.weak.sum(),len(data.pairs),flush=True)
