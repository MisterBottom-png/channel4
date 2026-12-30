"""Acyclic correction models. The same bytes feed Python and the JS worker.
Single-output experts use lab50's encoding. Joint models store their own
columns, layer sizes, temporal projections and optional prior weight.
"""
import base64
import struct
import numpy as np
from lab50 import quantized,LOCK,sha

def schema(hidden,branch):
    a,b=hidden
    assert 0<a<=192 and 0<=b<=192
    assert len(branch)==3 and (not any(branch) or min(branch)>0 and max(branch)<=192)
    dims=[(200,a)]
    if b:dims.append((a,b))
    width=b or a
    if not any(branch):dims.append((width,3))
    else:
        for h in branch:dims.extend([(width,h),(h,1)])
    return dims

def temporal_bytes(w,bias):
    # 3 spectral planes x 13 bands, two independent 8-window projections.
    assert w.shape==(39,8,2) and bias.shape==(39,2)
    return b''.join(quantized([(q,t)]) for q,t in zip(w,bias,strict=True))

def joint(cols,hidden,branch,skip,layers,temporal=None):
    cols=list(map(int,cols))
    assert len(cols)==len(set(cols))==(122 if temporal is not None else 200)
    assert min(cols)>=0 and max(cols)<996
    dims=schema(hidden,branch)
    assert [w.shape for w,b in layers]==dims
    data=struct.pack('<H6Bf',len(cols),*hidden,*branch,int(temporal is not None),skip)
    data+=np.asarray(cols,'<u2').tobytes()
    if temporal is not None:data+=temporal_bytes(*temporal)
    data+=quantized(layers)
    return dict(columns=cols,hidden=list(hidden),branch=list(branch),temporal=temporal is not None,
                skip=float(np.float32(skip)),bytes=len(data),data=base64.b64encode(data).decode(),
                digest=sha(data),baseline=LOCK,macs=sum(a*b for a,b in dims)+(624 if temporal else 0))

def unpack_joint(net):
    data=base64.b64decode(net['data'],validate=True)
    assert len(data)==net['bytes'] and sha(data)==net['digest'] and net['baseline']==LOCK
    m,a,b,x,y,z,t,skip=struct.unpack_from('<H6Bf',data)
    assert [a,b]==net['hidden'] and [x,y,z]==net['branch'] and skip==net['skip']
    assert bool(t)==net['temporal'] and m==(122 if t else 200)
    assert np.frombuffer(data,'<u2',m,12).tolist()==net['columns']
    pos=12+2*m
    def layer(n,k):
        nonlocal pos
        w=np.frombuffer(data,'i1',n*k,pos).reshape(n,k)
        pos+=n*k
        u=np.frombuffer(data,'<f4',k*2,pos).astype('f8')
        pos+=8*k
        return w*u[:k],u[k:]
    temp=None
    if t:
        temp=tuple(np.stack(v) for v in zip(*(layer(8,2) for _ in range(39))))
    layers=[layer(i,j) for i,j in schema(net['hidden'],net['branch'])]
    assert pos==len(data)
    return layers,temp

def apply_joint(net,x,prior,patch=None):
    layers,tmp=unpack_joint(net)
    x=x.astype('f8')
    if tmp is not None:
        w,b=tmp
        raw=patch.reshape(-1,3,8,13).transpose(0,1,3,2).reshape(-1,39,8)
        r=np.einsum('ngi,gio->ngo',raw,w)
        x=np.column_stack([x,np.tanh(r+b).reshape(-1,78)])
    assert x.shape==(len(prior),200)
    def step(v):
        w,b=layers.pop(0)
        return v@w+b
    h=np.tanh(step(x))
    if net['hidden'][1]:h=np.tanh(step(h))
    y=np.column_stack([step(np.tanh(step(h))) for _ in range(3)]) if any(net['branch']) else step(h)
    assert not layers and y.shape==prior.shape
    return y+net['skip']*np.log((prior+1e-8)/(1-prior+1e-8)).clip(-14,14)
