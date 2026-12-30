"""Candidate decisions for two jointly budgeted detectors. Always a
single global instrument weighting shared across all recordings.
First-layer signed nibbles, INT8 readouts. Binary and JSON sizes enforced.
"""
from pathlib import Path
import numpy as np
import sys
from panels import read,store,sha,home,Session,validation,mapped
from local import F
from equalize import logits
from ensemble import pairs,operate
from family import params,general,strike
from narrow import common,light
from learn import stamp

options={**pairs,
    'fineA':('renewed','widerNoise'),
    'fineB':('multiple','widerNoise'),
    'fineC':('multiple','widerAir'),
    'fineD':('singleSource','widerNoise'),
    'fineE':('widerAir','genuine'),
    'fineF':('widerAir','pairedRate'),
    'fineG':('widerAir','highBands'),
    'fineH':('widerAir','widerMix'),
    'fineI':('renewed','fullNoise'),
    'fineJ':('highBands','singleSource')}
def mix(data):
    cols=data['columns']
    mask=np.zeros(F+16*13,dtype='u1')
    mask[cols]=1
    assert cols==np.flatnonzero(mask).tolist()
    h=data['width']
    body=bytes.fromhex(data['weights'])
    assert len(body)==(len(cols)*h+1)//2+11*h+24
    return bytes([h])+np.packbits(mask,bitorder='little').tobytes()+bytes.fromhex(data.get('equalize',''))+body
def price(a,b):
    # Magic, flags, two masks, both network bodies, three interpolation
    # gains, 21 correction coefficients, six affine calibration terms and
    # three thresholds. Digest, JSON and LF added to the binary.
    n=6+len(mix(a))+len(mix(b))+12+84+36
    return 88+4*((n+2)//3)
def combine(root,models,weights=(.5,.5,.5),quant='aware'):
    paths=[root/(k+'-'+quant+'.json') for k in models]
    a,b=map(read,paths)
    for k,data in zip(models,(a,b)):
        assert data['main']==k and data['origin']==sha((root/(k+'-model.json')).read_bytes())
    proofs=[sha(f.read_bytes()) for f in paths]
    alpha=np.array(weights,dtype='f4').astype('f8')
    assert alpha.shape==(3,) and np.all(alpha>=0) and np.all(alpha<=1)
    assert ('equalize' in a)==('equalize' in b)
    cost=price(a,b)
    return (a,b),alpha,dict(names=models,quant=quant,sources=proofs,blend=alpha.tolist()),cost

def pilot(root,cache,models,tag,count,recipe=options,types=None,weights=None,quant='aware'):
    banks=[Session(root,cache,k) for k in validation]
    predictions={}
    for key in models:
        controls=recipe[key]
        fits,alpha,origin,total=combine(root,controls,weights.get(key,[.5]*3) if weights else [.5]*3,quant)
        if total>10000:
            print(key,'over budget, skipped',total,flush=True)
            continue
        for k,m in zip(controls,fits):
            if k not in predictions:predictions[k]=[logits(b,m) for b in banks]
        output=[a*alpha+b*(1.-alpha) for a,b in zip(*(predictions[k] for k in controls))]
        grid=types if types is not None else params(general,strike)
        operate(root,banks,output,grid,tag,key,origin,count,total)

if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    pilot(root,cache,sys.argv[5:],sys.argv[3],int(sys.argv[4]))
