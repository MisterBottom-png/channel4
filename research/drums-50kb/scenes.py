"""Make training scenes from single hits: ringing cymbals, quiet snares, hits on top of each other,
bass without kick, notes without any drum. Labels are exact because we place every hit.
usage: python scenes.py DATA N SEED OUT   (N scenes of 4 to 7 s; saves 16-bit sound + labels)"""
import os
for k in ("OPENBLAS_NUM_THREADS","OMP_NUM_THREADS","MKL_NUM_THREADS"):os.environ[k]="1"
import sys,json
from pathlib import Path
from multiprocessing import Pool
import numpy as np
from scipy.signal import lfilter
SR=48000
def init(d):
    global S,X,KITS,BY,NOTE
    d=Path(d);S=json.loads((d/'clips/shots.json').read_text());X=np.memmap(d/'clips/shots.f32',dtype='<f4',mode='r')
    BY={}
    for i,s in enumerate(S):BY.setdefault((s['bank'],s['kind']),[]).append(i)
    KITS=[b for b in sorted({s['bank'] for s in S}) if all((b,k) in BY for k in('kick','snare','cymbals'))]
    NOTE={k:[i for i,s in enumerate(S) if s['kind']==k] for k in ('bass','guitar','piano','synth','plucked','mallet','bowed','pizzicato','spiccato','tremolo')}
def tone(i,r,melodic=False):
    s=S[i];x=np.array(X[s['offset']:s['offset']+s['n']])
    sp=2**r.uniform(-.42,.45) if melodic else 2**r.uniform(-.2,.2)
    n=int((len(x)-1)/sp);x=np.interp(np.arange(n)*sp,np.arange(len(x)),x)
    a=r.uniform(.05,.28);low=lfilter([a],[1,a-1],x);x=low+(x-low)*2**r.uniform(-1.28,1.29)
    if r.random()<.5:x=x*np.exp(-r.uniform(0,4.9)*np.arange(n)/SR)
    p=np.abs(x).max();x=x/p
    e=np.abs(x[:9600]);on=int(np.argmax(e>.1));return x.astype('f4'),on
def scene(seed):
    r=np.random.default_rng(seed);n=int(SR*r.uniform(4,7));y=np.zeros(n,'f4');ev=[]
    real=r.random()<.4;kit=r.choice([k for k in KITS if k.startswith('egmd')!=real])
    src=lambda k:BY[(kit,k)] if r.random()<.85 else BY[(r.choice(KITS),k)]
    if kit in('rusty','unruly') and r.random()<.25:src2=lambda k:BY[('vcsl',k)] if ('vcsl',k) in BY else BY[(kit,k)]
    else:src2=src
    def put(i,t,g,melodic=False):
        x,on=tone(i,r,melodic);a=int(t*SR)-on;b=max(0,-a);m=min(n-max(a,0),len(x)-b)
        if m>0:y[max(a,0):max(a,0)+m]+=g*x[b:b+m]
    mode=r.choice(['cluster','dense','sparse','nodrum','ring'],p=[.32,.22,.12,.09,.25])
    level=r.uniform(.5,1,3)*np.array([1,.9,r.uniform(.25,.9)])
    def hit(k,t,q=0):
        if not .02<t<n/SR-.06:return
        idx=src2(('kick','snare','cymbals')[k])
        if k==2 and r.random()<(.75 if mode=='ring' else .35):
            long=[i for i in idx if S[i]['cat']=='long'];idx=long or idx
        quiet=k==1 and r.random()<.33
        if k==1:
            low=[i for i in idx if S[i]['vel']=='low'];idx=(low if quiet and low else idx)
        g=level[k]*2**r.uniform(-1.6,.4)*(2**r.uniform(-2.6,-.7) if quiet else 1)
        put(r.choice(idx),t,g);ev.append((round(float(t),4),int(k),round(float(g),3)))
    if mode!='nodrum':
        dens={'cluster':r.uniform(.7,2.5),'ring':r.uniform(.7,2.2),'dense':r.uniform(3,7),'sparse':r.uniform(.3,.8)}[mode]
        t=r.uniform(.05,.7);last=[-9,-9,-9]
        while t<n/SR:
            which=[k for k in range(3) if r.random()<((.7,.7,.75) if mode in('cluster','ring') else (.38,.35,.62))[k]] or [r.integers(3)]
            sync=r.choice([0,0,.005,.01,.016,.022])
            for k in which:
                u=t+(r.uniform(-sync,sync) if sync else 0)
                if u-last[k]>(.08,.06,.05)[k]:hit(k,u);last[k]=u
            if mode=='ring' and r.random()<.6:
                u=t+r.uniform(.09,.35)
                if u-last[2]>.05:hit(2,u);last[2]=u
            t+=max(.06,r.exponential(1/dens) if mode!='dense' else r.uniform(.6,1.4)/dens)
    music=r.random()<(1 if mode=='nodrum' else .62)
    if music:
        fam=r.choice(['bass','guitar','piano','synth','plucked','mallet','bowed','pizzicato','spiccato','tremolo'],size=r.integers(1,4),p=[.3,.12,.15,.08,.07,.05,.07,.06,.05,.05])
        amp=r.uniform(.08,.8)
        for f in fam:
            t=r.uniform(0,.4)
            while t<n/SR:
                for _ in range(r.integers(1,4) if f in('piano','guitar') else 1):put(r.choice(NOTE[f]),t,amp*r.uniform(.4,1),True)
                t+=r.choice([.125,.18,.25,.35,.5,.7,1.])*r.uniform(.8,1.2)
                if ev and r.random()<.4:t=ev[r.integers(len(ev))][0]+r.uniform(-.045,.04) if r.random()<.3 else t
                if r.random()<.02:break
                t=max(t,0) if r.random()<.98 else n
    c=r.uniform(.1,.98);h=10**r.uniform(-5.3,-2.4);y+=lfilter([c],[1,c-1],(r.random(n)-.5)*h).astype('f4')
    w=r.uniform(.01,.3)
    for d,g in ((r.uniform(.004,.045),w),(r.uniform(.05,.134),-.57*w)):
        d=int(d*SR);z=y.copy();z[d:]+=g*y[:-d];y=z
    p=np.abs(y).max()+1e-9
    if r.random()<.45:d=r.choice([.28,.63,1.16,2.1]);y=np.tanh(y/p*d*1.5);p=np.abs(y).max()
    y=y/p*r.uniform(.2,.96);return (y*32767).astype('<i2'),sorted(ev),kit,mode
if __name__=='__main__':
    d,N,seed,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4];rows=[];off=0
    with Pool(4,init,(d,)) as p,open(out+'.i16','wb') as f:
        for x,ev,kit,mode in p.imap(scene,range(seed,seed+N),chunksize=32):
            f.write(x.tobytes());rows.append(dict(offset=off,n=len(x),events=ev,kit=str(kit),mode=str(mode)));off+=len(x)
    Path(out+'.json').write_text(json.dumps(rows));print(N,'scenes',round(off/SR/3600,2),'hours')
