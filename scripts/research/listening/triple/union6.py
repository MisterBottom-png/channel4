"""One pair of hidden layers, independently calibrated support tests.
Do not mix fits, folds, or shared parameters. Preserve every distinct
table of counts over all three cutoffs. The final choice must still
replay through the real exporter and match these tables exactly.
"""
from pathlib import Path
import numpy as np
import sys
from collection6 import home,sha,read,store,locked

def combine(groups,k):
    unique={}
    total=0
    base=None
    for mode,x in groups.items():
        t=x['candidates'][str(k)]
        assert t['operations'][0]==[0]*7
        if base is None:base=t['points'][0]
        assert base==t['points'][0]
        for j,(op,counts) in enumerate(zip(t['operations'],t['points'],strict=True)):
            total+=1
            r=np.asarray(counts,dtype='<i8')
            assert r.shape==(3,12,10)
            key=r.tobytes()
            mass=op[1]+op[3]+.125*abs(op[5])
            if key not in unique or mass<unique[key][0]:
                unique[key]=(mass,[mode,j],op,counts)
    strengths,ids,ops,tables=zip(*unique.values())
    assert strengths[0]==0 and ops[0]==[0]*7
    return dict(eligible=len(ids),before=total,indices=ids,operations=ops,points=tables)

def record(root,folder,names):
    proof=sha((root/'prior-dev-results.json').read_bytes())
    for name in names:
        modes=['core-'+str(k) for k in range(1,5)]
        if (root/(name+'-coarse.json')).exists():modes.insert(0,'coarse')
        bank={}
        inputs={}
        code={'union6.py':sha((home/'union6.py').read_bytes())}
        digest=sha((root/(name+'-head.json')).read_bytes())
        for mode in modes:
            path=root/(name+'-'+mode+'.json')
            q=read(path)
            assert q['lock']==locked and q['model']==digest and q['verify']==proof
            assert q['grid']==mode and q['name']==name
            assert list(q['candidates'])==['1','2']
            assert all(sha((home/k).read_bytes())==d for k,d in q['code'].items())
            code.update(q['code'])
            bank[mode]=q
            inputs[mode]=sha(path.read_bytes())
        out={str(k):combine(bank,k) for k in [1,2]}
        print(name,*[(t['eligible'],t['before']) for t in out.values()],flush=True)
        store(folder/(name+'-union.json'),dict(name=name,verify=proof,lock=locked,grid='union',
            model=digest,inputs=inputs,code=code,candidates=out))

if __name__=='__main__':record(*map(Path,sys.argv[1:3]),sys.argv[3:])
