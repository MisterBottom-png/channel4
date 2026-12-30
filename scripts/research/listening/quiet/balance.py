"""Evaluate the signal-dependent operating point with fixed coefficients.
Every one of the calibration constants is included in the SDQ5 digest.
No classifier is combined with any other classifier. No holdout access.
"""
from pathlib import Path
import numpy as np
from scipy.special import expit
import sys,base64,re
from local import read,store,sha,here,infer,priorprob,previous
from contrasts import Contrast
from decision import setup
import grade,pressure,matched,fixed

def pack(net,r,kind='i8'):
    assert r['parameters'][0]==0
    assert np.array_equal(r['curve'],np.asarray([[1.,0.]]*3))
    compact=grade.pack(net,r,kind)[0]
    params=np.asarray(r['parameters'][1:],dtype='<f4').tobytes()
    data=base64.b64decode(compact['data'])
    assert data[:4]==b'SDQ4' and data[5]==1
    return grade.envelope(b'SDQ5'+data[4:]+params)

def check(root,cache,table,group,keys,precision):
    assert re.fullmatch('[-a-zA-Z0-9]+',group)
    source=root/(table+'.json')
    options=read(source)
    slots=grade.load(root,cache)
    banks=slots[:-1]
    inputs={t.name:[t.source,t.target] for t in slots}
    assert options['inputs']=={k:v for k,v in inputs.items() if k!='calibrate'}
    assert all(sha((here/n).read_bytes())==d for n,d in options['code'].items())
    pair=setup(Contrast(root/'features',cache,False))
    code={n:sha((here/n).read_bytes()) for n in ('grade.py','balance.py','pressure.py','matched.py',
        'margins.py','local.py','fair.ts','response.ts','confirm.mjs','fields.ts','fixed.py',
        '../percussion/DECISION.json','../percussion/decision.py')}
    output=group+'-study'
    data=dict(pressure=sha(source.read_bytes()),inputs=inputs,code=code,models={})
    predictions=dict(inputs=inputs,sources=code,choices={})
    condition=dict(source=pair.source,labels=pair.target,scores={
       'reference':matched.scores(pair,priorprob(pair),previous()[2])})
    for key in keys:
        v=options['models'][key]
        assert v['ok'] and v['positive']==0 and v['clean']>0
        head=v['head']
        path=root/(head+'-net.json')
        net=read(path)
        assert v['source']==sha(path.read_bytes())
        assert 'profile' not in net and 'skip' not in net and v['parameters'][0]==0
        assert all(sha((here/n).read_bytes())==d for n,d in net['code'].items())
        def render(b,kind):
            return expit(pressure.transform(b.x,infer(b.x,net,kind),*v['parameters']))
        ref=[render(b,'f32') for b in banks]
        for kind in (['i8','f16','f32'] if precision else ['i8']):
            probs=[render(b,kind) for b in banks]
            cuts=v['cuts']
            err=np.abs(np.concatenate(probs)-np.concatenate(ref))
            flips=int(np.sum((np.concatenate(probs)>=cuts)!=(np.concatenate(ref)>=cuts)))
            summary=fixed.curve(banks,probs,cuts,v['sets'] if kind=='i8' else None)
            for b in summary['sets'].values():
                if not precision:b.pop('trajectory')
            spec=dict(v,extra=True,curve=[[1.,0.]]*3)
            wire,n,m=pack(net,spec,kind)
            name=head+'-'+kind+'-'+key
            spec.update(encoding=kind,bytes=n,json=m,sha=wire['digest'],
                 error={'mae':float(err.mean()),'max':float(err.max()),'flips':flips,'logits':int(err.size)})
            spec.update(sets=summary['sets'],grid=summary['grid'])
            data['models'][name]=spec
            condition['scores'][name]=matched.scores(pair,render(pair,kind),cuts)
            grade.display(name,spec)
            if kind!='i8':continue
            assert m<=10000 and n<=10000
            raw={}
            for b,p in zip(banks,probs):
                buf=p.astype('<f4').tobytes()
                dest=group+'-'+name+'-'+b.name+'.scores'
                (cache/dest).open('xb').write(buf)
                raw[b.name]=[dest,sha(buf)]
            predictions['choices'][name]=dict(ref=output+'/'+name,wire=wire,probabilities=raw,sets=spec['sets'],
                n=n,m=m,cuts=cuts)
    store(root/(output+'.json'),data)
    store(root/(group+'-matched.json'),condition)
    store(root/(group+'.json'),predictions)

if __name__=='__main__':check(Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3],sys.argv[4],sys.argv[6:],bool(int(sys.argv[5])))
