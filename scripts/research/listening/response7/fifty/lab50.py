"""Shared training/development input with literal T6 inference and INT8 export.
No access from this loader to any reserve or historical test panel.
"""
from pathlib import Path
import sys
import base64
import struct
import numpy as np
here=Path(__file__).resolve().parent
triple=here.parent.parent/'triple'
sys.path.insert(0,str(triple))
from collection6 import Panel,fit,dev,mapped,sha,read,store,cuts
LOCK='a2439b7457f889f3fde0149b7ea465d98e758207f10ba5dbe2c2e8da74e551f4'
assert sha((triple/'candidate.json').read_bytes())==LOCK
write=store

def panel(root,cache,stage,key):
    assert key in fit+dev
    root,cache,stage=map(Path,(root,cache,stage))
    b=Panel(root,cache,key,key in fit).annotate()
    m=read(stage/(key+'.json'))
    assert m['source']==b.source and m['fingerprint']==LOCK and m['n']==b.n
    assert m['code']==sha((here/'prior.mjs').read_bytes())
    assert m['name']==key and m['fold']==b.meta['fold']
    b.p=mapped(stage/(key+'.f64'),m['scores'],(b.n,3),'<f8')
    z=mapped(stage/(key+'.f32'),m['local'],(b.n,19))
    b.z=b.z.copy()
    b.z[:,:19]=z
    b.digest['T6']=sha((stage/(key+'.json')).read_bytes())
    for name in ['low','colour']:
        path=root/(key+'-'+name+'.json')
        row=read(path)
        assert row['source']==b.source and row['count']==b.n and row['width']==64
        assert all(sha((triple/k).read_bytes())==d for k,d in row['code'].items())
        setattr(b,name,mapped(cache/(key+'.'+name),row['digest'],(b.n,64)))
        b.digest[name]=sha(path.read_bytes())
    md,raw=(root,cache) if key.startswith(('add-','kit-')) else (root.parent/'ghost',cache.parent/'ghost')
    meta=read(md/(key+'-patch.json'))
    assert meta['source']==b.source and meta['width']==312
    b.patch=mapped(raw/(key+'.patch'),meta['digest'],(b.n,312))
    b.digest['patch']=sha((md/(key+'-patch.json')).read_bytes())
    return b

def features(b,columns):
    idx=np.asarray(columns,dtype=np.int32)
    assert idx.ndim==1 and idx.min()>=0 and idx.max()<996
    out=np.empty((b.n,len(idx)),np.float32)
    for start,raw in [(0,b.x),(361,b.z),(553,b.low),(617,b.colour),(993,b.p)]:
        selected=np.flatnonzero((idx>=start)&(idx<start+raw.shape[1]))
        if len(selected):
            for i in range(0,b.n,8192):
                out[i:i+8192,selected]=raw[i:i+8192,idx[selected]-start]
    for plane in range(3):
        start=681+104*plane
        selected=np.flatnonzero((idx>=start)&(idx<start+104))
        if not len(selected):continue
        for i in range(0,b.n,4096):
            a=b.patch[i:i+4096,104*plane:104*(plane+1)].astype('f8')
            m=a.mean(1,keepdims=True)
            v=a[:,idx[selected]-start]
            out[i:i+4096,selected]=2*v/(v+m+1e-8)-1
    assert np.isfinite(out).all()
    return out

def quantized(layers):
    data=[]
    for weight,bias in layers:
        w=np.asarray(weight,dtype='<f4')
        b=np.asarray(bias,dtype='<f4')
        assert w.ndim==2 and b.shape==(w.shape[1],)
        assert np.isfinite(w).all() and np.isfinite(b).all()
        s=(np.abs(w).max(axis=0)/np.float32(127)).clip(min=np.float32(1e-10)).astype('<f4')
        data.extend([np.rint(w/s).clip(-127,127).astype('i1').tobytes(),s.tobytes(),b.tobytes()])
    return b''.join(data)

def encode(k,columns,layers,skip=0.):
    cols=list(map(int,columns))
    assert 1<=len(cols)<=512 and len(cols)==len(set(cols))
    assert 0<=min(cols) and max(cols)<996
    assert k in [0,1,2] and len(layers) in (2,3) and np.isfinite(skip)
    shape=[len(cols)]
    for w,bias in layers:
        assert w.shape[0]==shape[-1]
        shape.append(w.shape[1])
    assert shape[-1]==1 and all(0<u<=192 for u in shape[1:])
    a,b=shape[1],shape[2] if len(shape)>3 else 0
    data=(struct.pack('<HBBf',len(cols),a,b,skip)+np.asarray(cols,'<u2').tobytes()+quantized(layers))
    return dict(k=int(k),columns=cols,hidden=shape[1:-1],skip=float(np.float32(skip)),bytes=len(data),
                data=base64.b64encode(data).decode('ascii'),digest=sha(data),baseline=LOCK)

def unpack(net):
    data=base64.b64decode(net['data'],validate=True)
    assert len(data)==net['bytes'] and sha(data)==net['digest'] and net['baseline']==LOCK
    m,a,b,skip=struct.unpack_from('<HBBf',data)
    assert skip==net['skip'] and [x for x in (a,b) if x]==net['hidden']
    assert np.frombuffer(data,'<u2',m,8).tolist()==net['columns']
    at=8+2*m
    layers=[]
    for v in [*net['hidden'],1]:
        count=m*v
        w=np.frombuffer(data,'i1',count,at).reshape(m,v)
        at+=count
        s=np.frombuffer(data,'<f4',v*2,at).astype('f8')
        at+=8*v
        layers.append((w*s[:v],s[v:]))
        m=v
    assert at==len(data)
    return layers

def predict(net,x,p):
    layers=unpack(net)
    y=np.asarray(x,dtype='f8')
    assert y.shape[1]==len(net['columns'])
    for j,(w,bias) in enumerate(layers):
        y=y@w+bias
        if j<len(layers)-1:y=np.tanh(y)
    p=np.asarray(p,dtype='f8')
    assert p.shape==(len(y),)
    return y[:,0]+net['skip']*np.log((p+1e-8)/(1-p+1e-8)).clip(-14,14)

if __name__=='__main__':
    for name in ['first-validation','first-train']:
        b=panel(*sys.argv[1:4],name)
        order=np.random.default_rng(1285).permutation(996)
        x=features(b,order)
        assert np.array_equal(x[:,:64],features(b,order[:64]))
        assert np.array_equal(features(b,[993,994,995]),b.p.astype('f4'))
        net=encode(1,order[:160],[(np.zeros((160,64)),np.zeros(64)),(np.zeros((64,1)),np.ones(1))],.25)
        print(name,b.n,net['bytes'],predict(net,x[:,:160],b.p[:,1]).mean(),flush=True)
