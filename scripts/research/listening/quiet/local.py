"""Permitted development apertures. No paths computed from test names."""
from pathlib import Path
import numpy as np
import sys,hashlib
here=Path(__file__).parent
sys.path.insert(0,str(here.parent/'percussion'))
from inventory import read,store,sha

base=['first-train','broad-train','wide-train','tough-train','room-train','silent-train']
train=base+['density-train','stress-train','strings-train','solo-train','dry-train']
dev=['first-validation','broad-validation','select','density-check','noise-validation','strings-dev','stress-dev','calibrate']
groups=['kick','snare','cymbals']
F=361

class Lab:
    def __init__(self,dir,cache,key,training=False):
        if key not in (train if training else dev):raise ValueError('Forbidden split')
        self.name=key
        metapath=dir/(key+'.json')
        labels=dir/(key+'-target.json')
        self.meta=meta=read(metapath)
        assert meta['fold']==('train' if training else 'validation')
        assert meta['width']==F and meta['name']==key
        raw=cache/(key+'.f32')
        with raw.open('rb') as f:
            assert hashlib.file_digest(f,'sha256').hexdigest()==meta['digest']
        path=here/'fields.ts'
        assert meta['code']['fields.ts']==sha(path.read_bytes())
        refs=read(labels)
        self.source=sha(metapath.read_bytes())
        self.target=sha(labels.read_bytes())
        assert refs['source']==self.source and refs['fold']==meta['fold']
        a=np.memmap(raw,mode='r',dtype='<f4').reshape(-1,F+1)
        assert len(a)==meta['count']
        self.x=a[:,1:]
        self.times=a[:,0].astype('f8')/200
        self.rows=refs['labels']
        self.bounds=[]
        self.pure=[]
        # Per-frame training targets. Detection scores use all events.
        # Compare time distances in the original binary64 seconds. An early
        # trial rounded five proposal/class pairs over the training boundary.
        self.d=np.full((len(a),3),np.inf,dtype=np.float64)
        self.ghost=np.zeros(len(a),bool)
        self.low=np.zeros((len(a),3),bool)
        self.none=np.zeros(len(a),bool)
        self.combo=np.zeros(len(a),bool)
        self.hit_count=np.zeros(3,dtype=int)
        offset=0
        for t,(r,s) in enumerate(zip(self.rows,meta['rows'],strict=True)):
            assert s['seed']==r['seed'] and offset==s['offset']
            lo=offset;offset+=s['n'];hi=offset
            self.bounds.append([lo,hi])
            times=self.times[lo:hi]
            if not r['truth']:
                self.none[lo:hi]=True
                self.pure.append([t,[]])
            for k,at in r['truth']:
                d=np.abs(times-at)
                self.d[lo:hi,k]=np.minimum(self.d[lo:hi,k],d)
                self.hit_count[k]+=1
            if 'actors' in r:
                for v in r['actors']:
                    if v['kind']>2:continue
                    k=v['kind']
                    if v.get('weak') or v.get('level',10)<=.145:
                        near=np.abs(times-v['time'])<.023
                        if v.get('weak'):self.ghost[lo:hi]|=near
                        self.low[lo:hi,k]|=near
            self.combo[lo:hi]=(self.d[lo:hi]<.035).sum(axis=1)>1
        self.y=(self.d<.023).astype('f4')
        assert offset==len(a) and np.isfinite(self.x).all()

# Column groups only. Feature selection never uses held data.
def rows(names):
    grams={}
    def add(name,v):grams[name]=set(v)
    add('legacy',range(41))
    add('frozen',range(137))
    add('colour',[41+18*k+j for j in range(8) for k in range(5)])
    add('tail',[41+18*k+j for j in range(8,18) for k in range(5)])
    add('amounts',range(307,361))
    add('sides',[131,132,133,134,135,136])
    add('central',[41+18*k+j for j in range(18) for k in [1,2]])
    add('sparse',[41+18*k+j for j in range(18) for k in [0,1,2,3]])
    add('high',[41+18*k+j for j in [5,6,7,10,11,12,14,16,17] for k in range(5)])
    add('lite',[41+18*k+j for j in [9,10,11,12,14,16,17] for k in [0,1,2,3]])
    add('ratio',[307+6*r+j for j in range(6) for r in [0,2,3,4,5]])
    add('sub',[307+6*r+j for j in range(6) for r in [0,3,5]])
    add('core',[137+34*r+j for j in range(34) for r in [1,2]])
    add('rapid',[137+34*r+j for j in range(34) for r in [1]])
    add('melody',[137+34*r+j for j in range(20,34) for r in [0,1,3,4]])
    add('hold',[137+34*r+j for j in [20,21,22,23,26,27,28,31,32] for r in [0,1,2,3,4]])
    add('new',range(137,F))
    add('all',range(F))
    for j,key in enumerate(['white','pcen','super','mask','flux','stay','trend','harm']):
        end=4*j+(6 if j==7 else 4)
        for tag,p in [('full',range(5)),('',[1,2,3]),('fast',[0,1,2]),('side',[0,3,4])]:
            add(tag+key,[137+34*t+i for t in p for i in range(4*j,end)])
    pick=set()
    for name in names.split(','):
        if name.startswith('!'):pick-=grams[name[1:]]
        else:pick|=grams[name]
    if not pick:raise ValueError('No feature columns')
    return np.array(sorted(pick))

def matrices(weights,m,hidden):
    data=np.asarray(weights,dtype='f8')
    shapes=list(zip([m]+hidden,hidden+[3]))
    assert len(data)==sum((a+1)*b for a,b in shapes)
    at=0
    for a,b in shapes:
        v=data[at:at+a*b].reshape(a,b)
        at+=a*b
        yield v,data[at:at+b]
        at+=b

def quantized(v,precision='i8'):
    if precision=='i8':
        scale=np.clip(np.max(np.abs(v),axis=0)/127,1e-10,None).astype('<f4')
        w=np.rint(v/scale).clip(-127,127).astype(np.int8)
        return w.astype('f8')*scale,w.tobytes()+scale.tobytes()
    w=v.astype('<f4' if precision=='f32' else '<f2')
    return w.astype('f8'),w.tobytes()

def layers(model,precision='i8'):
    result=[]
    for a,b in matrices(model['weights'],len(model['inputs']),model['hidden']):
        decoded,packed=quantized(a,precision)
        bias=b.astype('<f4')
        result.append((decoded,bias.astype('f8'),packed+bias.tobytes()))
    return result

def infer(x,model,precision='i8'):
    from scipy.special import expit
    a=x[:,model['inputs']].astype('f8')
    for i,(w,b,_) in enumerate(layers(model,precision)):
        a=a@w+b
        if i<len(model['hidden']):
            mode=model['activation']
            if mode=='tanh':a=np.tanh(a)
            elif mode=='relu':a=np.maximum(0,a)
            elif mode=='silu':a*=expit(a)
            else:raise ValueError('activation')
    return a

def previous():
    path=here.parent/'percussion'/'DECISION.json'
    assert sha(path.read_bytes())=='05c68bf63434d8c7aa80e92fb1675a4d7467bc000b6ec286e4fe3772e3aa6247'
    decision=read(path)
    chosen=decision['methods'][decision['primary']]
    head=chosen['head']
    assert head['inputs']==list(range(131))+[133,134,137,138,141,142] and head['bytes']==4168
    return {**head,'inputs':list(range(137))},np.asarray(chosen['curve']),np.asarray(chosen['cuts'])

def priorprob(bank):
    from decision import logits,expit
    model,scaling,_=previous()
    return expit(logits(bank.x,model)*scaling[:,0]+scaling[:,1])
