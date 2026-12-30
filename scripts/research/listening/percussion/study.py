"""Shared numeric inputs. Refuse all test labels during engineering.
No file metadata, source name, status or seed enters any model."""
import numpy as np
from pathlib import Path
import hashlib, base64, json
from inventory import read,sha,store

width=143
drums=['kick','snare','cymbals']
classes=drums+['piano','guitar','bass','plucked','synth','mallet']
lab=['room-train','dry-train','solo-train','silent-train']
prior=['first-train','broad-train','tough-train','wide-train']
dev=['first-validation','broad-validation','noise-validation','calibrate','select']

def inputs(root,key):
    path=root/(key+'.json')
    meta=read(path)
    buf=root/(key+'.f32')
    with buf.open('rb') as f:
        assert hashlib.file_digest(f,'sha256').hexdigest()==meta['digest']
    assert meta['width']==width and meta['links']['set']==key
    table=np.memmap(buf,mode='r',dtype='<f4').reshape(-1,width+1)
    assert len(table)==meta['length']==sum(t['n'] for t in meta['rows'])
    return meta,sha(path.read_bytes()),table

class Bank:
    def __init__(self,root,key):
        if key not in lab+prior+dev:raise ValueError('Refuse held inputs')
        self.name=key
        self.meta,self.digest,table=inputs(Path(root),key)
        target=Path(root)/(key+'-truth.json')
        truth=read(target)
        assert not truth['proof'] and truth['prior']==self.digest
        assert truth['fold']==self.meta['fold']==('validation' if key in dev else 'train')
        self.target=sha(target.read_bytes())
        self.rows=truth['labels']
        assert len(self.rows)==len(self.meta['rows'])
        self.times=table[:,0].astype('f8')/200
        self.x=table[:,1:]
        self.y=np.zeros((len(table),3),np.float32)
        self.groups=np.full(len(table),-1,dtype=np.int16)
        self.bounds=[]
        self.pure=[]
        p=0
        for ri,(tag,row) in enumerate(zip(self.rows,self.meta['rows'])):
            assert tag['seed']==row['seed'] and p==row['offset']
            lo=p
            p+=row['n']
            self.bounds.append([lo,p])
            for family,t in tag['truth']:
                d=np.abs(self.times[lo:p]-t)
                self.y[lo:p,family]=np.maximum(self.y[lo:p,family],d<.023)
            if not tag['truth']:
                types=sorted(set(t['kind'] for t in tag.get('actors',[])))
                g=next(iter(types),-1)
                self.groups[lo:p]=g
                self.pure.append([ri,types])
        assert p==len(self.times) and np.isfinite(self.x).all()

def signal(x):
    def spike(i):return np.clip(.65*x[:,i]+.37*x[:,i+1]+.28*x[:,i+5]-.24*np.maximum(0,x[:,i+3]),0,1)
    low,body,mid,splash,hiss,air=map(spike,range(0,36,6))
    u=np.clip((x[:,37]-.04)/.40,0,1)
    noise=u*u*(3-2*u)
    return np.stack([low*np.clip(1.45-1.6*x[:,3],0,1)*(.34+.42*np.clip(x[:,4]*1.7,0,1)+.24*body),
        (.40*mid+.32*splash+.28*body)*(.22+.78*noise)*(.65+.35*np.clip(x[:,10]+x[:,16],0,1)),
        (.73*air+.27*hiss)*(.42+.58*np.clip(x[:,34]*4+.45*noise,0,1))],axis=1)

def oldlogits(x,weights=None):
    if weights is None:
        p=json.loads(Path('engine/hits.json').read_bytes())
        b=base64.b64decode(p['data'])
        assert sha(b)==p['digest']
        w=np.frombuffer(b,dtype='<f2').astype('f4')
    else:w=np.asarray(weights,dtype='f4')
    h=(len(w)-3)//45
    assert h>0 and len(w)==h*45+3
    return np.tanh(x[:,:41]@w[:h*41].reshape(41,h)+w[41*h:42*h])@w[42*h:-3].reshape(h,3)+w[-3:]

def subset(name):
    # The first 41 are identical to the released measurements. Every
    # later block has 8 relative powers, 4 fluxes and 3 flatness/peak pairs.
    base=np.arange(width)
    block=(base-41)%18
    freq=(base>=41)&(base<131)
    masks={
      'flux':freq&(block>=8)&(block<12),
      'flat':freq&(block>=12)&(block%2==0),
      'peak':freq&(block>=12)&(block%2==1),
      'colour':freq&(block<8),
      'pitch':(base>=131)&((base-131)%4<2),
      'shape':(base>=131)&((base-131)%4>=2),
      'body':(base<36)&np.isin(base%6,[0,1,2,3,5]),
      'legacy':base<41,
      'context':(freq&((base<59)|(base>=77)))|(base>=135)
    }
    if name=='all':return base
    if name=='legacy':return base[:41]
    if name=='short':return base[~masks['context']&~np.isin(base,[6*i+3 for i in range(6)]+[39])]
    if name.startswith('no-'):
        return base[~np.logical_or.reduce([masks[k] for k in name[3:].split('-')])]
    raise ValueError(name)
