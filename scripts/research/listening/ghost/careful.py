"""Only the kick is new here. Reuse earlier snare and cymbal terms.
Compare a body-only control to the same fit with harmonic continuity.
Preserve an unmodified family control and a fixed-threshold ablation.
"""
from pathlib import Path
import numpy as np
from scipy.special import expit
import sys
from panels import read,store,sha,home,Session,validation
from balance5 import catalog,weights
from duet import combine,mix
from special5 import design
from joint5 import combine_features
from margin import probe
from pitch5 import guard
from learn import stamp

def keys(x,s):
    t=np.zeros((len(x),20,3))
    t[:,:18]=x
    t[:,18,0]=-np.clip(-.25-s,0.,3.5)
    t[:,19,0]=-np.clip(.95-s,0.,3.5)
    return t

def test(root,cache,parents,tag,presets):
    banks=[Session(root,cache,key) for key in validation]
    for entry in parents:
        exp,name,kind=entry.split(':')
        base=root/(exp+'-'+name+'_'+kind+'.json')
        first=read(base)
        selected=first['results']['gate']
        assert selected['robust']==27
        rule=np.asarray(selected['rule'],'f8')
        nets,alpha,origin,total=combine(root,catalog[name],weights[name],'smooth')
        state=[design(b,nets,alpha) for b in banks]
        source=name+'-'+kind+'-special'
        path=root/(source+'.json')
        head=read(path)
        state=[(z,combine_features(z,cues,x,head)) for z,cues,x in state]
        for mode in presets:
            f=root/(mode+'-pitch.json')
            m=read(f)
            factors=[(0.,0.),(.25,0.),(.5,0.),(1.,0.),(0.,.125),(0.,.25),(0.,.5),(0.,1.),(.35,.25)]
            coeff=np.zeros((len(factors),3,20))
            coeff[:,:,:18]=rule[None]
            coeff[:,0,18:]=np.array(factors,'<f4').astype('f8')
            states=[(z,keys(c,guard(b,m))) for (z,c),b in zip(state,banks)]
            n=6+sum(len(mix(row)) for row in nets)+12+46+36+len(bytes.fromhex(head['raw']))+60
            cost=88+4*((n+2)//3)
            assert cost==first['estimate']+80 and cost<=10000
            proof={**origin,'expert':source,'digest':sha(path.read_bytes()),
             'pitch':mode,'guard':sha(f.read_bytes()),'original':sha(base.read_bytes()),
             'context':stamp(['recheck5.py','special5.py','calfit.py','joint5.py','pitch5.py','careful.py'])}
            key=name+'_'+kind+'_'+mode
            probe(root,banks,states,coeff,[len(coeff),1,1],tag,key,proof,cost)
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    test(root,cache,sys.argv[5:],sys.argv[3],sys.argv[4].split(','))
