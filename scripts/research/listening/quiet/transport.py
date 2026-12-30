"""Assemble development-only compact predictions and matching evidence.
Never choose a candidate on a diagnostic or an unopened test.
"""
import json,sys,base64,re
from pathlib import Path
import numpy as np
from scipy.special import expit
from local import here,store,read,sha,infer,previous,priorprob
import grade,second

def model(root,ref):
    src,key=ref.split('/')
    assert re.fullmatch('[a-zA-Z0-9_-]+',src) and re.fullmatch('[a-zA-Z0-9_-]+',key)
    src=root/(src+'.json')
    name,precision,scaling=key.rsplit('-',2)
    assert precision=='i8'
    records=read(src)
    netpath=root/(name+'-net.json')
    net=read(netpath)
    selected=records['models'][key]
    assert selected['source']==sha(netpath.read_bytes())
    for q in [net['code'],records['code']]:
        for path,digest in q.items():assert sha((here/path).read_bytes())==digest,path
    score=second if 'skip' in net else grade
    wire,n,m=score.pack(net,selected)
    assert n==selected['bytes'] and m==selected['json'] and selected['sha']==wire['digest']
    return records,net,selected,wire

def verify(root,cache,output,choices):
    assert re.fullmatch('[a-zA-Z0-9_-]+',output)
    sets=grade.load(root,cache)
    inputs={t.name:[t.source,t.target] for t in sets}
    result=dict(inputs=inputs,choices={},sources={k:sha((here/k).read_bytes()) for k in [
        'fields.ts','response.ts','transport.py','local.py','fit.py','second.py','grade.py','../percussion/DECISION.json']})
    for ref in choices:
        records,net,value,wire=model(root,ref)
        assert inputs==records['inputs']
        key=ref.split('/')[1]
        assert key not in result['choices']
        print('attach',key,value['bytes'],value['json'],flush=True)
        probabilities={}
        for b in sets[:-1]:
            z=second.predict(b,net) if 'skip' in net else infer(b.x,net)
            slope=np.asarray(value['curve'])
            p=expit(z*slope[:,0]+slope[:,1])
            data=p.astype('<f4').tobytes()
            path=output+'-'+key+'-'+b.name+'.scores'
            (cache/path).open('xb').write(data)
            probabilities[b.name]=[path,sha(data)]
        result['choices'][key]=dict(ref=ref,wire=wire,probabilities=probabilities,
            sets=value['sets'],n=value['bytes'],m=value['json'],cuts=value['cuts'])
    store(root/(output+'.json'),result)

if __name__=='__main__':verify(Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3],sys.argv[4:])
