"""Audit the reimplementation on known controls. The 75 real inputs and
test sources are deliberately outside the development feature reader."""
from pathlib import Path
import base64,sys
import numpy as np
from local import read,sha,store,here,previous,priorprob
from decision import logits,setup,calibrate
import grade

def check(root,cache,out):
    reference=here.parent/'percussion'/'DECISION.json'
    head,curve,cuts=previous()
    old=read(reference)['validation']['candidate']
    oldpath=root.parent/'percussion'/'lean0-trainmodel.json'
    assert old['train']==sha(oldpath.read_bytes())
    original=read(oldpath)
    path=root/'clone-net.json'
    control=read(path)
    for k in ['weights','loss','gain']:
        assert original[k]==control[k],k
    assert control['inputs']==list(range(137))
    assert all(sha((here/n).read_bytes())==d for n,d in control['code'].items())
    assert grade.encode(control,'i8')[-4168:]==base64.b64decode(head['coefficients'])
    sets=grade.load(root,cache)
    scaled=calibrate(logits(sets[-1].x,head),sets[-1].y)
    assert np.array_equal(scaled,curve)
    pairs=grade.point(sets[:-1],[priorprob(b) for b in sets[:-1]],cuts)
    for key,v in old['development']['sets'].items():
        assert pairs['sets'][key]['counts']==v['counts']
    for key in ['strings-dev','stress-dev']:
        locked=read(root/('ref-'+key+'.json'))['reports']['all']['reference']['body']
        matrix=pairs['sets'][key]['counts']
        assert locked['missing']['byClass']==[x[4] for x in matrix]
        for k,r in enumerate(locked['per']):
            assert [r[s] for s in ('reference','detected','hits')]==matrix[k][:3]
    assert np.asarray(pairs['sets']['density-check']['counts']).sum(0)[[0,1,2,4]].tolist()==[1118,377,251,44]
    proof=dict(source=sha(oldpath.read_bytes()),decision=sha(reference.read_bytes()),replica=sha(path.read_bytes()),
               coefficients=len(control['weights']),bytes=head['bytes'],sha=head['digest'],curve=curve.tolist(),
               cuts=cuts.tolist(),sets=pairs['sets'],script=sha(Path(__file__).read_bytes()))
    store(root/(out+'.json'),proof)
    grade.display('Audited',pairs)

if __name__=='__main__':check(Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3])
