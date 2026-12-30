"""An extra 25 ms eligibility check on already-admissible operating
points. No additional intervention. All measurements are development only.
"""
import numpy as np
from pathlib import Path
import sys
from collection6 import home,locked,read,sha,store,dev
from measure6 import develop,CALL,HIT,NEG,WEAK,OVER,ALL,ABSENT,CLEAN
from choose6 import labels
from join6 import guard
from scan6 import network
from rivals6 import support
from pitch6 import add_pitch
from envelope6 import extend
from dye6 import add_colour

def narrow(targets,prior):
    # Reuse the identical matching kernel. Multiplying both clocks,
    # center times AND separation by two is exact in binary. Verify the
    # only potential discrepancy (the fixed floating-point epsilon)
    # is immaterial on all proposal/reference pairs before proceeding.
    for k,family in enumerate(targets):
        for s in family:
            for j,(u,v,x,y,_,mask) in enumerate(s.info):
                if u==v:continue
                points=s.cands[u:v,0]
                times=s.truth[x:y,0]
                if mask==s.k0:times=np.append(times,s.center[j])
                for t in times:
                    d=np.abs(points-t)
                    assert not ((d>.02500004999)&(d<.02500010001)).any()
            s.cands[:,0]*=2
            s.truth[:,0]*=2
            s.center=s.center*2
            s.gap*=2
            r=prior[s.b.name]
            t=r['details']['25']
            c=r['counts'][k]
            ref=[c[0],c[1],c[3],c[4],t['recalls'].get('ghost',{}).get('matched',[0]*3)[k] if k==1 else 0,
                t['recalls'].get('concurrent',{}).get('matched',[0]*3)[k]]
            a=t.get('extra')
            ref+=([a['triple'][f][k] for f in ('matched','hallucination','clean')] if a else [0]*3)
            z=s.score(np.zeros(s.b.n),np.zeros((1,7)))[0]
            assert np.array_equal(ref,z[:9]),(s.b.name,k,ref,z)
            s.expected=z

def compute(banks,sets,k,ops,logits):
    # Context selector is encoded in the integer part of the gate.
    # Convert it back before using the same fixed scoring routine.
    v=np.empty((len(ops),len(sets),10),dtype='i8')
    codes=np.floor(np.abs(ops[:,4])).astype('i8')
    for tag in np.unique(codes):
        ok=codes==tag
        group=ops[ok].copy()
        group[:,4]-=tag*np.sign(group[:,4])
        for i,s in enumerate(sets):
            assert s.b is banks[i]
            for close in (0,1):s.cands[:,4+close]=support(s.b,k,tag,close)[s.keep]
            v[ok,i]=s.score(logits[i],group)
    expected=np.stack([s.expected for s in sets])
    assert np.array_equal(v[0],expected)
    good=np.ones(len(v),bool)
    for col in [HIT,WEAK,OVER,ALL,CLEAN]:
        good&=(v[:,:,col]>=expected[:,col]).all(1)
    for col in [NEG,ABSENT]:
        good&=(v[:,:,col]<=expected[:,col]).all(1)
    good&=(v[:,:,CALL]-v[:,:,NEG]-v[:,:,HIT]<=expected[:,CALL]-expected[:,NEG]-expected[:,HIT]).all(1)
    assert good[0]
    return v,good

def test(root,cache,out,names):
    banks,sets=develop(root,cache)
    narrow(sets,read(root/'prior-dev-results.json')['sets'])
    print('Strict comparison agrees with all frozen counts',flush=True)
    for name in names:
        key,mode=(name.split('/') if '/' in name else [name,'coarse'])
        a=labels(root,root,[name],'coarse')[name]
        original=read(root/(key+'-'+mode+'.json'))
        net=read(root/(key+'-head.json'))
        config=net['config']
        for b in banks:
            b.z=b.z[:,:192]
            if config.get('lowPitch'):add_pitch(root,cache,b)
            elif config.get('colour'):add_colour(root,cache,b)
            elif max(config['columns'])>=192:extend(b,b.x)
        y=[network(net,b) for b in banks]
        candidates={}
        for j,k in enumerate(config['outputs']):
            c=a['classes'][k]
            # Require all prior nominal constraints, even for the
            # second timing window. The unchanged operation stays first.
            selected=guard(c)==3
            if k==1:selected&=(c['value'][:,0,:,WEAK]>=c['value'][0,0,:,WEAK]).all(1)
            subset=np.flatnonzero(selected)
            tab,yes=compute(banks,sets[k],k,c['tags'][subset],[q[:,j] for q in y])
            keep=subset[yes]
            assert keep[0]==0
            candidates[str(k)]=dict(eligible=len(keep),before=len(selected),checked=len(subset),indices=keep.tolist(),
                operations=c['tags'][keep].tolist(),points=c['value'][keep].tolist(),strict=tab[yes].tolist())
            print(name,k,len(selected),len(subset),len(keep),flush=True)
        code={**original['code'],**{k:sha((home/k).read_bytes()) for k in ['narrow6.py','join6.py','choose6.py',
             'rivals6.py','pitch6.py','envelope6.py','dye6.py']}}
        store(out/(key+'-strict.json'),dict(lock=locked,model=a['model'],verify=original['verify'],
              name=key,grid='strict',input=a['source'],table=mode,candidates=candidates,code=code))

if __name__=='__main__':test(*map(Path,sys.argv[1:4]),sys.argv[4:])
