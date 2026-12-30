"""Independent FP and quantized inference for exported detector parity.
Store predictions before reading any development reference events.
"""
import numpy as np
from scipy.special import expit
from pathlib import Path
import sys
from collection6 import Panel,dev,home,read,sha,store,locked,cuts
from scan6 import network
from rivals6 import support
from envelope6 import extend
from pitch6 import add_pitch
from dye6 import add_colour

def predict(p,b,models,point,fp,root,cache):
    ans=p.copy()
    hats=[]
    common=b.z[:,:192]
    for m in models:
        b.z=common
        if not m:
            hats.append(None)
            continue
        c=m['config']
        if c.get('lowPitch'):
            assert c['featureCode']==sha((home/'pitch6.py').read_bytes())
            add_pitch(root,cache,b)
        elif c.get('colour'):
            assert c['featureCode']==sha((home/'dye6.py').read_bytes())
            add_colour(root,cache,b)
        elif max(c['columns'])>=192:
            assert c['featureCode']==sha((home/'envelope6.py').read_bytes())
            extend(b,b.x)
        hats.append(network(m,b,fp))
    b.z=common
    for k in range(3):
        high,up,low,down,gate,rate,both=point[k]
        if not up and not down:continue
        group=int(abs(gate)) if abs(gate)>1 else 0
        ok=support(b,k,group,gate>=0)>=abs(gate)-group
        odds=np.log((p[:,k]+1e-8)/(1-p[:,k]+1e-8)).clip(-14,14)
        z=hats[0 if k==0 else 1][:,max(0,k-1)]-rate*odds
        step=np.where(ok,np.maximum(0,(z-high)*up),0.)
        damp=np.where(ok if both else True,np.minimum(0,(z-low)*down),0.)
        correction=(step+damp).clip(-5.5,5.5)
        ans[:,k]=np.where(correction==0,p[:,k],expit(odds+correction))
    return ans

def estimate(root,cache,selection,tag,keys):
    path=root/(selection+'.json')
    options=read(path)['rows']
    active={}
    for name in keys:
        setting=options[name]
        use=setting['binary']>7239
        pair=[]
        for k,entry in enumerate(setting['choice']['banks']):
            f=root/(entry.split('/')[0]+'-head.json')
            assert setting['sources'][k]==sha(f.read_bytes())
            pair.append(read(f) if use or k else None)
        assert all(m is None or m['lock']==locked for m in pair)
        active[name]=(pair,setting['choice']['point'])
    reports={k:{} for k in keys}
    for key in dev:
        b=Panel(root,cache,key)
        assert not hasattr(b,'rows')
        for name,(pair,point) in active.items():
            f=predict(b.p,b,pair,point,True,root,cache)
            q=predict(b.p,b,pair,point,False,root,cache)
            raw=np.stack([q,f]).astype('<f8')
            assert np.isfinite(raw).all()
            dst=cache/(tag+'-'+name+'-'+key+'.obs')
            dst.open('xb').write(raw.tobytes())
            reports[name][key]=dict(source=b.source,scores=sha(raw.tobytes()),n=b.n,maximum=abs(q-f).max(0).tolist(),
                flips=np.sum((q>=cuts)!=(f>=cuts),axis=0).tolist())
    for name,tables in reports.items():
        print(name,sum(u['n'] for u in tables.values()),np.array([t['flips'] for t in tables.values()]).sum(0))
    store(root/(tag+'-expected.json'),dict(lock=locked,selection=sha(path.read_bytes()),
             sources={k:sha((home/k).read_bytes()) for k in ('collection6.py','scan6.py','rivals6.py','envelope6.py','pitch6.py','low-pitch.ts','dye6.py','colour.ts','expected6.py')},models=reports))
if __name__=='__main__':estimate(*map(Path,sys.argv[1:3]),*sys.argv[3:5],sys.argv[5:])
