"""One change in calibration order. Protect neighboring proposals
before the original screen and union all passing rows with the prior
late-protection comparison. Do not write to the original tables.
"""
from pathlib import Path
import copy,sys
import numpy as np
from collection6 import home,locked,sha,read,store,cuts
from measure6 import develop,ALL,CLEAN,BASS
from narrow6 import narrow
from scan6 import network,grid,evaluate
from rivals6 import support,interventions
from pitch6 import add_pitch
from envelope6 import extend
from dye6 import add_colour
from protect6 import covered
from placement6 import scored,evaluate as both
def combine(panels,k):
    unique={}
    for v in panels.values():
        c=v['candidates'][str(k)]
        for op,counts in zip(c['operations'],c['points'],strict=True):
            original=unique.setdefault(tuple(op),counts)
            assert counts==original
    return dict(operations=list(unique),points=list(unique.values()))

class Early:
    def __init__(self,t,features,mask):
        self.b=t.b
        self.t=t
        self.expected=t.expected
        self.mask=mask
        self.t.cands[:,4:6]=features
    def score(self,z,opt,cut=None):
        t=self.t
        return scored(t.info,t.center,t.cands,t.truth,t.gap,t.k0,t.count,t.max,
               cuts[t.k] if cut is None else cut,np.ascontiguousarray(opt,dtype='f8'),z[t.keep],self.mask)

def test(root,cache,folder,names):
    banks,wide=develop(root,cache)
    tight=[[copy.copy(t) for t in classes] for classes in wide]
    for family in tight:
        for t in family:
            t.cands=t.cands.copy()
            t.truth=t.truth.copy()
    narrow(tight,read(root/'prior-dev-results.json')['sets'])
    proof=sha((root/'prior-dev-results.json').read_bytes())
    print('Timing safeguards before pruning, base checked',flush=True)
    rivals={};masks={}
    for name in names:
        original=root/(name+'-hold2.json')
        q=read(original)
        model=root/(name+'-head.json')
        net=read(model)
        config=net['config']
        assert q['lock']==locked and q['verify']==proof and q['model']==sha(model.read_bytes())
        assert all(sha((home/k).read_bytes())==d for k,d in q['code'].items())
        for b in banks:
            b.z=b.z[:,:192]
            if config.get('lowPitch'):add_pitch(root,cache,b)
            elif config.get('colour'):add_colour(root,cache,b)
            elif max(config['columns'])>=192:extend(b,b.x)
        y=[network(net,b) for b in banks]
        candidates={}
        steps={}
        for j,k in enumerate(config['outputs']):
            if k not in masks:masks[k]=[covered(t.b,k,2)[t.keep] for t in wide[k]]
            for tag in ([0] if not k else range(5)):
                if (k,tag) not in rivals:
                    rivals[k,tag]=[np.column_stack([support(t.b,k,tag,h)[t.keep] for h in (0,1)]) for t in wide[k]]
            contexts=[{u:rivals[k,u][i] for u in ([0] if not k else range(5))} for i in range(len(banks))]
            scores=[t[:,j] for t in y]
            # Keep all old rows. Only the earlier application of the mask
            # changes the eligibility of the other points in the grid.
            panels={'late':q}
            for variant in ([0] if not k else range(1,5)):
                s=[Early(t,context[variant],mask) for t,context,mask in zip(wide[k],contexts,masks[k],strict=True)]
                ops=interventions('core',k) if k else grid('coarse')
                c=evaluate(s,scores,k,ops)
                for op in c['operations']:
                    if op[4]:op[4]+=variant*np.sign(op[4])
                panels['early'+str(variant)]={'candidates':{str(k):c}}
                print(name,k,variant,'shortlist',c['fitted'],c['distinct'],c['eligible'],flush=True)
            data=combine(panels,k)
            all_ops=np.array(data['operations'])
            result=both(wide[k],tight[k],k,all_ops,[z[t.keep] for z,t in zip(scores,wide[k])],masks[k],contexts)
            assert result['points']==[data['points'][o] for o in result['indices']]
            v=np.asarray(result['points'])[:,0]
            print(name,k,'both',q['candidates'][str(k)]['eligible'],result['eligible'],
                  'contacts',v[:,10:,ALL].sum(1).max(),'clean',v[:,10:,CLEAN].sum(1).max(),
                  'bass',v[:,6,BASS].min(),flush=True)
            # Every old late setting must survive this union, including
            # those with identical counts but different timestamps.
            old=q['candidates'][str(k)]
            assert set(map(tuple,old['operations']))<=set(map(tuple,result['operations']))
            candidates[str(k)]=result
            steps[str(k)]={key:[c['fitted'],c['distinct'],c['eligible']]
                for key,m in list(panels.items())[1:] for c in m['candidates'].values()}
        code={**q['code'],**{s:sha((home/s).read_bytes()) for s in ['early6.py','SCREEN.md']}}
        store(folder/(name+'-early.json'),dict(lock=locked,model=q['model'],verify=q['verify'],grid='early',
            input=sha(original.read_bytes()),name=name,steps=steps,candidates=candidates,code=code))

if __name__=='__main__':test(*map(Path,sys.argv[1:4]),sys.argv[4:])
