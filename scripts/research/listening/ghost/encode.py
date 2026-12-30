"""One size ceiling covers binary weights, scales, biases, masking,
templates, thresholds, auxiliary heads, digest, base64 JSON and LF.
Only complete wire objects are eligible for nomination.
"""
import numpy as np
from pathlib import Path
import base64,json,sys
from panels import sha,read,store,home,F
from local import layers
from learn import stamp

def floats(x):return np.array(x,dtype='<f4').tobytes()
def common(m):
    return bytes([['tanh','relu','silu'].index(m['activation']),len(m['hidden']),*m['hidden']])
def blocks(m):
    return b''.join(data for w,b,data in layers(m))
def serialize(root,id,calibration,cuts,modifier=None):
    f=root/(id+'-model.json')
    ref=[sha(f.read_bytes())]
    m=read(f)
    extra=b''
    if 'main' in m:
        assert m['inputs']==list(range(59))
        extra=floats(m['skip'])+common(m)+bytes([59])+blocks(m)
        f=root/(m['main']+'-model.json')
        assert m['parent']==sha(f.read_bytes())
        ref.append(m['parent'])
        m=read(f)
    suffix=b''
    if modifier is not None:
        rules=np.array(modifier,'f4')
        assert rules.shape in [(7,),(3,7)]
        suffix=bytes([rules.size//7])+floats(rules)
    flags=int(bool(extra))*2+int(bool(suffix))
    params=b''
    cols=m['inputs']
    shape=0
    if 'atoms' in m:
        a=m['atoms']
        shape=1
        params=bytes([int(a['timed'])])+floats([a['confidence'],a['prior']])+np.asarray(a['values'],dtype='u1').tobytes()
        assert len(params)==204
    elif 'shared' in m:
        from reinforce import lane
        shape=2
        cols=m['body']
        w,b,data=lane(m,'i8')
        params=bytes(w.shape)+data
    extent=F+16*13+(24 if shape==1 else 0)
    bits=np.zeros(extent,dtype='u1')
    bits[cols]=1
    assert cols==np.flatnonzero(bits).tolist()
    buf=b'SDG5'+bytes([shape,flags])+common(m)+np.packbits(bits,bitorder='little').tobytes()
    buf+=params+blocks(m)+extra+suffix+floats(calibration)+floats(cuts)
    digest=sha(buf)
    encoded=dict(data=base64.b64encode(buf).decode('ascii'),digest=digest)
    text=(json.dumps(encoded,separators=(',',':'))+'\n').encode()
    assert len(text)==88+4*((len(buf)+2)//3)
    if max(len(text),len(buf))>10000:raise ValueError('Detector exceeds budget')
    return dict(binary=len(buf),bytes=len(text),wire=encoded,digest=sha(text),fit=ref)

def plain(root,id,point='floor',scope='natural',size=75):
    src=root/(id+'-i8-'+scope+'-'+str(size)+'.json')
    table=read(src)
    row=table['results'][point]
    obj=serialize(root,id,table['curve'],row['selected'])
    assert obj['bytes']==table['estimate']
    return dict(**obj,model=id,policy=sha(src.read_bytes()),index=point,
        table=row,curve=table['curve'],operation=None,experiment=src.stem)
def family(root,id,tag,point='floor'):
    src=root/(tag+'-'+id+'.json')
    table=read(src)
    row=table['results'][point]
    scale=[[1.,0.]]*3
    obj=serialize(root,id,scale,row['selected'],row['rule'])
    assert obj['bytes']==table['estimate']
    return dict(**obj,model=id,policy=sha(src.read_bytes()),index=point,table=row,curve=scale,operation=row['rule'],experiment=src.stem)
def shared(root,id,tag,key,point='floor'):
    src=root/(tag+'-'+id+'.json')
    table=read(src)
    view=table['results'][key]
    row=view['results'][point]
    obj=serialize(root,id,view['curve'],row['selected'],table['rules'][key])
    assert obj['bytes']==table['estimate']
    return dict(**obj,model=id,policy=sha(src.read_bytes()),index=point,table=row,curve=view['curve'],operation=table['rules'][key],experiment=src.stem)
def write(root,tag,targets):
    entries={}
    for name in targets:
        mode,*keys=name.split(':')
        assert name not in entries
        item=dict(plain=plain,profile=family,common=shared)[mode](root,*keys)
        entries[name]=item
        print(name,item['binary'],item['bytes'],item['digest'])
    store(root/(tag+'.json'),dict(choices=entries,code=stamp(['encode.py','../quiet/local.py'])))
if __name__=='__main__':write(Path(sys.argv[1]),sys.argv[2],sys.argv[3:])
