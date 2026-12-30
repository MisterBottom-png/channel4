"""Pack one self-contained, budgeted decoder. No classifier, parameter,
table for inference or normalization constant is loaded from side files.
"""
from pathlib import Path
import numpy as np
from lab50 import read,write,sha,LOCK,triple,unpack
from joint import unpack_joint
import base64,struct,json
T6=(triple/'candidate.json').read_bytes()
assert sha(T6)==LOCK and len(T6)==10000
anchor=json.loads(T6)
prefix=base64.b64decode(anchor['data'],validate=True)
assert len(prefix)==7434 and sha(prefix)==anchor['digest']

def binary(net):
    if 'k' in net:unpack(net)
    else:unpack_joint(net)
    b=base64.b64decode(net['data'],validate=True)
    assert sha(b)==net['digest'] and len(b)==net['bytes']
    return b

def emit(folder,selected,mode=0):
    # Low bits 1 and 2 enable secondary snare/cymbal evidence.
    assert isinstance(mode,int) and mode in [0,2,4,6]
    active={}
    ops={}
    for q in selected:
        k,h=q['k'],q['action']
        assert 0<=k<3 and h in ['add','reject'] and (k,h) not in ops
        net=read(folder/(q['path']+'.json'))
        assert net['digest']==q['digest'] and net['baseline']==LOCK
        if 'k' in net:assert net['k']==k
        if k in active:assert active[k]['digest']==net['digest']
        active[k]=net
        ops[k,h]=q
    arch=0
    blocks=b''
    if active:
        if all('k' in v for v in active.values()):
            arch=1
            for k,net in sorted(active.items()):blocks+=binary(net)
        else:
            arch=2
            assert len(set(q['digest'] for q in active.values()))==1
            blocks=binary(next(iter(active.values())))
    data=prefix+b'T7'+bytes([1,arch,sum(1<<k for k in active),mode])
    for k in range(3):
        a,b=ops.get((k,'add'),{}),ops.get((k,'reject'),{})
        assert 0<=a.get('gate',0)<=4 and not b.get('gate',0)
        values=[x.get(n,0.) for x in [a,b] for n in ('beta','threshold')]
        assert all(np.isfinite(v) and v==np.float32(v) for v in values)
        data+=struct.pack('<BBffff',int(bool(a))+2*int(bool(b)),a.get('gate',0),*values)
    data+=blocks
    assert len(data)==7434+60+len(blocks)
    model=dict(data=base64.b64encode(data).decode('ascii'),digest=sha(data))
    payload=(json.dumps(model,separators=(',',':'))+'\n').encode()
    assert len(payload)<=50000
    return model,dict(bytes=len(payload),packed=len(data),parameters=len(blocks),mode=mode,arch=arch,
        active=sorted(active),raw=sha(data),digest=sha(payload))

def wire(folder,outputs,tag,selection,mode=0):
    model,stats=emit(folder,selection,mode)
    path=outputs/(tag+'.json')
    write(path,model)
    assert sha(path.read_bytes())==stats['digest']
    write(outputs/(tag+'-meta.json'),dict(name=tag,baseline=LOCK,operations=selection,**stats))
    return stats
