"""Read the sealed raw logits and frozen model choice only. Score no
new labels. Write the expected calibrated per-candidate output before
running the independent TypeScript model."""
from pathlib import Path
import numpy as np
from scipy.special import expit
import sys
from panels import read,store,sha,home,Session,validation,mapped
from conditional import features,move
from family import tie

def collect(root,cache,run):
    table=root/(run+'.json')
    file=read(table)
    panels=[Session(root,cache,k) for k in validation]
    result={}
    for i,(name,entry) in enumerate(file['choices'].items()):
        path=root/(entry['experiment']+'.json')
        assert entry['policy']==sha(path.read_bytes())
        key=entry['model']
        assert entry['fit'][0]==sha((root/(key+'-model.json')).read_bytes())
        source=root/(key+'-i8-observed.json')
        observed=read(source)
        assert observed['model']==entry['fit'][0]
        raw=mapped(cache/(key+'-i8.raw'),observed['digest'],(-1,3),'<f8')
        group={}
        v=entry['operation']
        scale=np.asarray(entry['curve'],dtype='f4').astype('f8')
        path=cache/(run+'-'+str(i)+'.expect')
        with path.open('xb') as f:
            for b in panels:
                row=observed['raw'][b.name]
                assert row['source']==b.source and row['patch']==b.patchkey
                x=raw[row['offset']:row['offset']+row['length']]
                assert sha(x.tobytes())==row['digest']
                if v is not None:
                    if len(v)==7:x=move(x,features(b,x),v)
                    else:x=x+np.einsum('ijk,kj->ik',tie(b,x),np.asarray(v,'f4').astype('f8'))
                p=expit(x*scale[:,0]+scale[:,1])
                assert np.isfinite(p).all()
                group[b.name]=dict(source=b.source,patch=b.patchkey,n=len(p),digest=sha(p.tobytes()))
                f.write(p.tobytes())
        result[name]=dict(observed=sha(source.read_bytes()),payload=sha(path.read_bytes()),groups=group)
        print(name,len(raw),flush=True)
    store(root/(run+'-expected.json'),dict(models=result,table=sha(table.read_bytes()),
             script=sha(Path(__file__).read_bytes())))
if __name__=='__main__':collect(*map(Path,sys.argv[1:3]),sys.argv[3])
