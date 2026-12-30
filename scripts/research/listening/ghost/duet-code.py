"""One SDH5 object includes both networks, all quantization, class
interpolation coefficients, logit corrections and thresholds."""
import base64,json,sys
from pathlib import Path
import numpy as np
from scipy.special import expit
from panels import read,store,sha,home,Session,validation
from equalize import logits
from horizon import augmented
from duet import combine,mix
from family import tie
from learn import stamp

def make(root,tag,key,point):
    path=root/(tag+'-'+key+'.json')
    policy=read(path)
    observations=root/(tag+'-'+key+'-observed.json')
    assert policy['prediction']==sha(observations.read_bytes())
    proof=read(observations)
    origin=proof['models']
    selected=policy['results'][point]
    (a,b),alpha,source,cost=combine(root,origin['names'],origin['blend'],origin['quant'])
    assert source==origin
    f=lambda data:np.asarray(data,'<f4').tobytes()
    curve=[[1.,0.]]*3
    rule=selected['rule']
    extended=len(rule[0])==14
    if extended:
        assert 'equalize' in a
        cost+=112
    x=b'SDH5'+bytes([2,6 if extended else 5 if 'equalize' in a else 4])+mix(a)+mix(b)+f(alpha)+f(rule)+f(curve)+f(selected['selected'])
    obj=dict(data=base64.b64encode(x).decode('ascii'),digest=sha(x))
    body=(json.dumps(obj,separators=(',',':'))+'\n').encode()
    assert cost==len(body)==policy['estimate']<=10000
    item=dict(binary=len(x),bytes=len(body),wire=obj,digest=sha(body),fit=origin['sources'],model=key,
        operation=rule,curve=curve,policy=sha(path.read_bytes()),table=selected,index=point,experiment=path.stem)
    return item,proof,(a,b),alpha,policy['prediction']

def save(root,cache,run,targets):
    expected={};catalog={}
    banks=[Session(root,cache,k) for k in validation]
    for i,name in enumerate(targets):
        tag,key,point=name.split(':')
        entry,proof,(a,b),alpha,digest=make(root,tag,key,point)
        catalog[name]=entry
        path=cache/(run+'-'+str(i)+'.expect')
        controls=np.asarray(entry['operation'],'f8')
        groups={}
        with path.open('xb') as f:
            for panel in banks:
                u,v=logits(panel,a),logits(panel,b)
                z=u*alpha+v*(1.-alpha)
                slope=augmented(panel,z,u,v) if controls.shape[1]==14 else tie(panel,z)
                y=z+np.einsum('ijk,kj->ik',slope,controls)
                for k,r in enumerate(entry['table']['choices']):
                    origin=np.asarray(proof['coefficients'][r],'f8')
                    raw=z+np.einsum('ijk,kj->ik',slope,origin)
                    assert sha(raw.tobytes())==proof['digest'][panel.name][r]
                    assert np.array_equal(raw[:,k],y[:,k])
                raw=expit(y).astype('<f8').tobytes()
                f.write(raw)
                groups[panel.name]=dict(source=panel.source,patch=panel.patchkey,n=len(y),digest=sha(raw))
        expected[name]=dict(observed=digest,payload=sha(path.read_bytes()),groups=groups)
        print(name,entry['bytes'],entry['digest'],flush=True)
    table=root/(run+'.json')
    store(table,dict(choices=catalog,code=stamp(['duet-code.py','horizon.py','nibbles.py','equalize.py','duet.py','family.py'])))
    store(root/(run+'-expected.json'),dict(models=expected,table=sha(table.read_bytes()),
         script=sha(Path(__file__).read_bytes())))
if __name__=='__main__':save(*map(Path,sys.argv[1:3]),sys.argv[3],sys.argv[4:])
