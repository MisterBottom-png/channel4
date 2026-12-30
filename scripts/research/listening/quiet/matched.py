"""An unseen version of each matched counterexample in the validation fold.
Use only to choose the operating policy and investigate source confusions.
Report the total target events, extra calls from the absent half, matched
attacks from the present half, and conditional discrimination.
"""
import numpy as np
from pathlib import Path
import sys
import grade,second,transport
from local import read,store,sha,here,priorprob,previous,infer
from contrasts import Contrast
from decision import setup,cells,reduce
from scipy.special import expit

def scores(b,p,cuts):
    count=cells([b],[p],np.asarray([cuts]))[0][:,0,:]
    # Per-class conditional evaluation at the physical added hits alone.
    # Activations are measured before suppression in both paired versions.
    v=np.zeros((3,8),dtype='i8')
    for i in range(1,len(b.rows),2):
        t=b.rows[i]
        absent,present=b.bounds[i-1:i+1]
        k=t['target']
        def high(a,z,at):
            m=(np.abs(b.times[a:z]-at)<.023)
            return p[a:z,k][m].max(initial=0.)
        for h in t['actors']:
            if h['kind']!=k:continue
            base=high(*absent,h['time'])
            new=high(*present,h['time'])
            yes=new>=cuts[k]
            wrong=base>=cuts[k]
            v[k]+=[1,wrong,yes,yes and not wrong,new>base,h['weak'],h['weak'] and yes,h['weak'] and wrong]
    assert v[:,0].sum()==b.sets[:,0].sum()
    return dict(events=reduce(count,b),conditional=v.tolist())

def compare(root,cache,out,ids):
    b=setup(Contrast(root/'features',cache,False))
    record=dict(source=b.source,labels=b.target,script=sha((here/'matched.py').read_bytes()),scores={})
    for key in ['reference']+ids:
        if key=='reference':
            p=priorprob(b)
            cuts=previous()[2]
        else:
            _,net,f,_=transport.model(root,key)
            raw=second.predict(b,net) if 'skip' in net else infer(b.x,net)
            slope=np.array(f['curve'])
            p=expit(raw*slope[:,0]+slope[:,1])
            cuts=f['cuts']
        scoreset=scores(b,p,cuts)
        record['scores'][key]=scoreset
        total=np.sum(scoreset['conditional'],axis=0)
        print(key,round(100*scoreset['events']['micro'],2),*total.tolist(),flush=True)
    store(root/(out+'.json'),record)
if __name__=='__main__':compare(Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3],sys.argv[4:])
