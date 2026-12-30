"""Candidate conditioning in logit space. Test fixed acoustic controls
separately before learning any extra coefficients. No clock priors,
source-specific constants or strong-exclusivity assumptions."""
import numpy as np
from numba import njit
from scipy.special import expit
from panels import read,store,sha,home,Session,validation,mapped
from grid import setup,compare
from learn import stamp
from study5 import show
from pathlib import Path
import sys

@njit(cache=True)
def flank(p,frames,bounds):
    n=p.shape[0]
    maximum=np.zeros(n,'f8')
    for lo,hi in bounds:
        left=right=lo
        for i in range(lo,hi):
            while frames[i]-frames[left]>148:left+=1
            while right<hi and frames[right]-frames[i]<=148:right+=1
            h=0.
            for j in range(left,right):
                d=abs(frames[i]-frames[j])
                if d<=8:continue
                q=min(1.,(d-8)/5.,(149-d)/60.)
                for k in range(3):h=max(h,p[j,k]*q)
            maximum[i]=h
    return maximum

def clamp(u):return np.clip(u,0.,1.)
def features(b,z):
    p=expit(z)
    x=b.x.astype('f8')
    mass=x[:,40]
    attack=x[:,[0,6,12,18,24,30]].max(1)
    below=clamp((.60-mass)*4.)*clamp((.62-attack)*3.)
    available=flank(p,b.frames,b.bounds)
    rival=np.maximum(p[:,[1,2,0]],p[:,[2,0,1]])
    alone=1-clamp(rival[:,1]*3.)
    ringing=clamp((x[:,325:330].mean(1)-.22)*2.8)
    bed=clamp((.895-x[:,307:312].mean(1))*2.2)
    strong=clamp((mass-.39)*4.)
    return dict(below=below,available=available,rival=rival,alone=alone,bed=bed,ring=ringing,weight=strong)
def move(z,inputs,values):
    strength,decay,cross,assist,pad,side,gate=np.asarray(values,dtype='f4').astype('f8')
    f=inputs
    prior=np.minimum(1.,f['available']*1.3)
    lift=f['below']*f['alone']*prior
    other=f['rival']
    row=z-(strength*f['bed']+decay*f['ring'])[:,None]-cross*other
    row[:,1]+=assist*lift-pad*f['weight']
    row[:,1]+=side*f['below']*f['alone']-gate*f['ring']*(1-f['weight'])
    return row

# Single-factor tests followed by combinations. No protected reference
# scores are inputs to this code.
rules={
 'body':(1.6,.68,0,0,0,0,0),
 'rival':(0,0,.9,0,0,0,0),
 'light':(0,0,0,2.4,0,0,0),
 'weight':(0,0,0,0,1.4,0,0),
 'direct':(0,0,0,0,0,2.4,0),
 'either':(0,0,.65,2.4,.42,0,0),
 'soft':(1.25,.4,.4,2.4,0,0,0),
 'quiet':(1.55,.65,.36,3.8,.18,0,0),
 'room':(1.55,.65,0,4.,0,0,0),
 'decay':(1.55,.65,0,5.,.35,0,1.),
 'equal':(1.,.55,0,3.2,.65,.6,0),
 'pitched':(1.,.55,.72,3.2,.65,.6,0),
 'sharp':(2.,.7,0,5.2,.3,.25,.6),
 'tight':(1.,1.4,.65,4.,.45,.25,.8)
}
def run(root,cache,parents,tag,grid,steps=50,scope='natural'):
    panels=[Session(root,cache,k) for k in validation]
    emitted={}
    for id in parents:
        src=root/(id+'-i8-observed.json')
        s=read(src)
        raw=mapped(cache/(id+'-i8.raw'),s['digest'],(-1,3),'<f8')
        projected={}
        for b in panels:
            r=s['raw'][b.name]
            assert r['source']==b.source and r['patch']==b.patchkey
            z=raw[r['offset']:r['offset']+r['length']]
            f=features(b,z)
            assert sha(z.tobytes())==r['digest']
            projected[b.name]=[z,f]
        path=root/(tag+'-'+id+'-locked.json')
        store(path,dict(model=sha(src.read_bytes()),code=stamp(['conditional.py']),settings=grid,
           expected={k:[sha(move(z,f,r).tobytes()) for z,f in projected.values()] for k,r in grid.items()}))
        emitted[id]=(s['binary'],sha(path.read_bytes()),projected)
    for b in panels:setup(b.annotate())
    code=stamp(['grid.py','conditional.py','study5.py','../percussion/decision.py'])
    for id,(size,digest,seen) in emitted.items():
        total=88+4*((size+28+1+2)//3)
        table={}
        for name,values in grid.items():
            z=[move(*seen[b.name],values) for b in panels]
            q=compare(panels,z,steps,scope=='platt')
            show(id+'-'+name,scope,q,total)
            table[name]={k:v for k,v in q.items() if k in ('results','curve')}
        store(root/(tag+'-'+id+'.json'),dict(source=digest,results=table,code=code,
             rules=grid,scope=scope,steps=steps,estimate=total,labels={b.name:b.target for b in panels}))

if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    tag,version=sys.argv[3:5]
    grid=rules if version=='all' else {k:rules[k] for k in version.split(',')}
    run(root,cache,sys.argv[5:],tag,grid)
