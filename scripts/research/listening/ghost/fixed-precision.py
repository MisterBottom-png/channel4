"""Deployment precision ablation at fixed operating point.

Replace both compressed backbones with the original float/int8 tensors,
retaining the tiny already-quantized snare expert, all logit terms, and
the thresholds. The 4-bit variant includes training-only readout refit.
No deployment of the deliberately over-budget controls.
"""
from pathlib import Path
import numpy as np
from scipy.special import expit
import sys
from panels import read,store,sha,home,Session,validation,mapped
from local import layers
from evidence import menu
from horizon import augmented
from joint5 import combine_features
from renewal import family,state
from learn import stamp
from grid import setup,at,ghosts
from decision import cells

def predict(p,b,m,precision):
    nets,alpha,head,rule,origin,_=m
    outputs=[]
    for base in nets:
        path=p/(base['main']+'-model.json')
        assert sha(path.read_bytes())==base['origin']
        model=read(path)
        assert base['columns']==model['inputs'] and model['activation']=='tanh'
        (a,d,_),(c,f,_)=layers(model,precision)
        x=menu(b.x,b.patch,np.asarray(model['inputs'])).astype('f8')
        h=np.tanh(x@a+d)
        outputs.append((h,h@c+f))
    (l,u),(r,v)=outputs
    z=u*alpha+v*(1.-alpha)
    cues=augmented(b,z,u,v)
    x=np.column_stack([l,r,cues[:,:,1]])
    k=combine_features(z,cues,x,head)
    return expit(z+np.einsum('ijk,kj->ik',k,rule))

def main(root,cache,tag,observations):
    chosen=read(home/'NOMINATION.json')
    lock=sha((home/'NOMINATION.json').read_bytes())
    raw=read(root/(observations+'.json'))
    assert raw['lock']==lock
    backbone=family(root,chosen['source'])
    assert chosen['measured']['evaluation']==backbone[-1]
    code=stamp(['fixed-precision.py','renewal.py','joint5.py','special5.py','horizon.py','../quiet/local.py','grid.py'])
    sets={}
    banks=[Session(root,cache,key) for key in validation]
    cuts=np.array(raw['cuts']['nominee'],dtype='f8')[None,:]
    estimates={'int4':[],'i8':[],'f32':[]}
    for b in banks:
        meta=raw['records'][b.name]
        assert meta['source']==b.source and meta['patch']==b.patchkey
        y=mapped(cache/(observations+'-'+b.name+'.prob'),meta['digest'],(4,len(b.x),3),'<f8')[3]
        p=expit(state(b,backbone)[2])
        assert np.max(np.abs(p-y))<2.e-6 and np.all((p>=cuts)==(y>=cuts))
        estimates['int4'].append(y)
        proof={'int4':dict(digest=sha(y.tobytes()))}
        for mode in ('i8','f32'):
            q=predict(root,b,backbone,mode)
            blob=q.astype('<f8').tobytes()
            with (cache/(tag+'-'+b.name+'-'+mode+'.prob')).open('xb') as f:f.write(blob)
            proof[mode]=dict(digest=sha(blob),rms=np.sqrt(np.mean((y-q)**2,axis=0)).tolist(),
                     flips=np.sum((y>=cuts)!=(q>=cuts),axis=0).tolist())
            estimates[mode].append(q)
        sets[b.name]=proof
        print(b.name,proof['f32']['flips'],flush=True)
    pointer=root/(tag+'-observed.json')
    store(pointer,dict(code=code,lock=lock,measures=sets,
            original=sha((root/(observations+'.json')).read_bytes()),cuts=cuts.tolist()))
    for b in banks:setup(b.annotate())
    table={}
    for mode,scores in estimates.items():
        data=cells(banks,scores,cuts)
        out=at(banks,data,np.zeros(3,'i4'))
        h=int(ghosts(banks[6],scores[6],cuts,data[6])[0])
        if mode=='int4':
            assert h==chosen['audit']['ghost']
            for k,t in out.items():assert t['counts']==chosen['measured']['sets'][k]['counts']
        table[mode]=dict(sets=out,ghost=h)
        print(mode,h,out['stress-dev']['counts'],out['density-check']['micro'],flush=True)
    assert code==stamp(code)
    store(root/(tag+'.json'),dict(source=sha(pointer.read_bytes()),table=table,code=code,lock=lock))

if __name__=='__main__':main(*map(Path,sys.argv[1:3]),*sys.argv[3:])
