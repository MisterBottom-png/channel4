"""Paired ablations at ONE shared cutoff per family. Include the
reference unchanged and the same 0.25 factor on each residual, as well
as float-vs-quantized at that point. Results never choose thresholds.
"""
import numpy as np
from pathlib import Path
import sys
from scipy.special import expit
from panels import read,store,sha,home,Session,validation
from renewal import family,state
from renew_probe import delta
from margin import setup,cells,ghosts,at
from learn import stamp

def evaluate(root,cache,parents,recipes,tag):
    banks=[Session(root,cache,key) for key in validation]
    for name in parents:
        models=family(root,name)
        features=[state(b,models) for b in banks]
        observations={}
        losses={}
        forecasts={}
        base=read(root/(name+'.json'))['results']['gate']
        cuts=np.asarray(base['selected'],'f8')[None,:]
        for m in ['control']+recipes:
            path=root/(name+'-'+m+'-renew.json')
            settings=None if m=='control' else read(path)
            outputs=forecasts[m]={}
            for precision in ('int','float'):
                arrays=[]
                for b,s in zip(banks,features):
                    z,_,target,x=s
                    v=np.zeros_like(z) if m=='control' else delta(settings,x,target,precision)
                    arrays.append(expit(target+.25*v))
                outputs[precision]=arrays
            losses[m]={}
            for b,a,v in zip(banks,outputs['int'],outputs['float']):
                losses[m][b.name]=dict(peak=float(np.max(np.abs(a-v))),
                     rms=float(np.sqrt(np.mean((a-v)**2))),flips=int(np.sum((a>=cuts)!=(v>=cuts))))
            observations[m]=dict(model=None if m=='control' else sha(path.read_bytes()),
                scores={k:[sha(a.tobytes()) for a in v] for k,v in outputs.items()})
        code=stamp(['renewal.py','renew_probe.py','fixed5.py','grid.py','margin.py','../percussion/decision.py'])
        p=root/(tag+'-'+name+'-observed.json')
        store(p,dict(sources={b.name:b.source for b in banks},code=code,settings=observations,
               cut=cuts.tolist(),parent=models[-1],error=losses))
        for b in banks:
            if not hasattr(b,'args'):setup(b.annotate())
        tables={}
        for m,outputs in forecasts.items():
            tables[m]={}
            for k,arrays in outputs.items():
                points=cells(banks,arrays,cuts)
                ghost=int(ghosts(banks[6],arrays[6],cuts,points[6])[0])
                wire=int(ghosts(banks[9],arrays[9],cuts,points[9])[0])
                sets=at(banks,points,np.zeros(3,'i4'))
                if m=='control':
                    assert ghost==base['ghost']
                    for key in sets:assert base['sets'][key]['counts']==sets[key]['counts']
                tables[m][k]=dict(ghost=ghost,wire=wire,sets=sets)
                if k=='int':
                    f=sets['density-check']
                    x=np.array(sets['stress-dev']['counts'])
                    c=x.sum(0)
                    d=np.array(f['counts']).sum(0)
                    print(name,m,ghost,c[4],c[1]-c[2]-c[4],round(100*f['micro'],2),
                       d[1]-d[2],wire,'/'.join(map(str,x[:,1]-x[:,2]-x[:,4])),flush=True)
        assert stamp(code)==code
        store(root/(tag+'-'+name+'.json'),dict(tables=tables,source=sha(p.read_bytes()),
                   targets={b.name:b.target for b in banks},code=code))
if __name__=='__main__':evaluate(*map(Path,sys.argv[1:3]),sys.argv[5:],sys.argv[4].split(','),sys.argv[3])
