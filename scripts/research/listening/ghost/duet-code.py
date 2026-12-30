"""One SDH5 object includes both networks, all quantization, class
interpolation coefficients, logit corrections and thresholds."""
import base64,json,sys
from pathlib import Path
import numpy as np
from scipy.special import expit
from panels import read,store,sha,home,Session,validation
from equalize import logits
from horizon import augmented
from special5 import design
from recheck5 import recheck
from joint5 import combine_features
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
    assert source=={k:origin[k] for k in source}
    expert=None
    if 'expert' in origin:
        p=root/(origin['expert']+'.json')
        expert=read(p)
        assert origin['digest']==sha(p.read_bytes()) and source==expert['origin']
    f=lambda data:np.asarray(data,'<f4').tobytes()
    curve=[[1.,0.]]*3
    rule=selected['rule']
    flags=5 if 'equalize' in a else 4
    extra=b''
    if expert:
        flags={11:7,18:8,20:9}[len(rule[0])]
        cols=np.array(rule)
        if flags==9:
            assert not cols[1:,18:].any()
            cols=cols[:,:18]
        assert not cols[[0,2],-4:].any()
        q=np.r_[cols[:,:-4].ravel(),cols[1,-4:]]
        if flags>=8:
            packed=np.asarray(q*32,'i1')
            assert np.array_equal(q,packed/32.)
            correction=packed.tobytes()
        else:correction=f(q)
        extra=bytes.fromhex(expert['raw'])
        assert len(extra)==a['width']+b['width']+22
        if flags==9:
            p=root/(origin['pitch']+'-pitch.json')
            guard=bytes.fromhex(read(p)['raw'])
            assert origin['guard']==sha(p.read_bytes()) and len(guard)==52
            extra+=guard+f(rule[0][18:])
        cost=88+4*((6+len(mix(a))+len(mix(b))+12+len(correction)+len(extra)+36+2)//3)
    else:
        if len(rule[0])==14:
            assert 'equalize' in a
            flags=6;cost+=112
        correction=f(rule)
    x=b'SDH5'+bytes([2,flags])+mix(a)+mix(b)+f(alpha)+correction+extra+f(curve)+f(selected['selected'])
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
                if controls.shape[1] in (11,18,20):
                    expert=read(root/(proof['models']['expert']+'.json'))
                    fn=recheck if controls.shape[1]==11 else combine_features
                    z,cues,x=design(panel,(a,b),alpha)
                    slope=fn(z,cues,x,expert)
                    if controls.shape[1]==20:
                        from careful import keys
                        from pitch5 import guard
                        slope=keys(slope,guard(panel,read(root/(proof['models']['pitch']+'-pitch.json'))))
                else:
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
    store(table,dict(choices=catalog,code=stamp(['duet-code.py','horizon.py','special5.py','recheck5.py','joint5.py','careful.py','pitch5.py','nibbles.py','equalize.py','duet.py','family.py'])))
    store(root/(run+'-expected.json'),dict(models=expected,table=sha(table.read_bytes()),
         script=sha(Path(__file__).read_bytes())))
if __name__=='__main__':save(*map(Path,sys.argv[1:3]),sys.argv[3],sys.argv[4:])
