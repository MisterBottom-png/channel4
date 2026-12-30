"""Calibrated and uncalibrated development reliability and PR frontiers.
Run only after the nominee is registered. Do not select a new threshold
on the curves. The candidate operating point is included in each curve.
"""
from pathlib import Path
import numpy as np
from panels import read,store,sha,home,Session,validation,mapped
from grid import setup,ghosts
from decision import cells,reliability
from learn import stamp
import sys
def grade(root,cache,name):
    base=root/(name+'.json')
    raw=read(base)
    assert sha((home/'NOMINATION.json').read_bytes())==raw['lock']
    old=read(home/'NOMINATION.json')['measured']['sets']
    banks=[Session(root,cache,key).annotate() for key in validation]
    pred=[]
    for b in banks:
        setup(b)
        x=raw['records'][b.name]
        assert x['source']==b.source and x['patch']==b.patchkey
        pred.append(mapped(cache/(name+'-'+b.name+'.prob'),x['digest'],(4,x['n'],3),'<f8'))
    t=np.r_[.001,.005,np.arange(1,100)/100.,.995,.999]
    cuts=np.repeat(t[:,None],3,1).astype('f4').astype('f8')
    tables={}
    for i,method in enumerate(raw['methods']):
        test=[p[i] for p in pred]
        levels=np.vstack([cuts,raw['cuts'][method]])
        reports=cells(banks,test,levels)
        hits=ghosts(banks[6],test[6],levels,reports[6])
        wire=ghosts(banks[-1],test[-1],levels,reports[-1])
        if i==3:
            for d,b in zip(reports,banks):
                assert d[:,-1].tolist()==old[b.name]['counts']
            assert hits[-1]==old['stress-dev']['ghost'][0]
        tables[method]=dict(curves={b.name:x.tolist() for b,x in zip(banks,reports)},
              levels=levels.tolist(),ghost=hits.tolist(),wire=wire.tolist(),
              reliability={b.name:reliability(b.y,p) for b,p in zip(banks,test)})
        print(method,'hits',hits[-1],'paired',wire[-1],flush=True)
    store(root/(name+'-scores.json'),dict(lock=raw['lock'],methods=tables,source=sha(base.read_bytes()),
                code=stamp(['curve5.py','grid.py','../percussion/decision.py'])))
if __name__=='__main__':grade(*map(Path,sys.argv[1:3]),sys.argv[3])
