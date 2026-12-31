"""Second set of overlap scenes: many more kits, boomy and re-tuned kicks, toms and small percussion that must not be counted.
Writes features directly, no sound is stored. usage: python scenes2.py DATA HOURS SEED [high]   'high' makes the third set, where half of the kicks are tuned high"""
import os
for k in ("OPENBLAS_NUM_THREADS","OMP_NUM_THREADS","MKL_NUM_THREADS"):os.environ[k]="1"
import sys,json
from pathlib import Path
import numpy as np
from scipy.signal import lfilter
import scenes as A
SR=48000;HIGH=0
def load(d):
    if getattr(load,'done',0):return
    d=Path(d);A.S=json.loads((d/'clips/shots2.json').read_text());A.X=np.memmap(d/'clips/shots2.f32',dtype='<f4',mode='r');A.BY={}
    for i,s in enumerate(A.S):A.BY.setdefault((s['bank'],s['kind']),[]).append(i)
    A.KITS=[b for b in sorted({s['bank'] for s in A.S}) if all((b,k) in A.BY for k in('kick','snare'))]   # a kit without cymbals borrows them
    A.NOTE={k:[i for i,s in enumerate(A.S) if s['kind']==k] for k in ('bass','guitar','piano','synth','plucked','mallet','bowed','pizzicato','spiccato','tremolo')}
    g={}
    for k in A.KITS:g.setdefault(k.split(':')[0],[]).append(k)
    load.g=g;load.fam=[f for f in('rusty','unruly','egmd','star','slakh','neuro') if f in g];load.w=np.array([dict(rusty=.12,unruly=.12,egmd=.24,star=.36,slakh=.1,neuro=.06)[f] for f in load.fam]);load.w/=load.w.sum();load.done=1
def tone(i,r,melodic=False,wide=.2):
    s=A.S[i];x=np.array(A.X[s['offset']:s['offset']+s['n']]);k=s['kind']
    if melodic:sp=2**r.uniform(-.42,.45)
    elif k=='kick' and HIGH and r.random()<.5:sp=2**r.uniform(.8,1.8)   # a small bass drum tuned high
    elif k=='kick' and r.random()<.4:sp=2**r.uniform(-.35,.75)
    else:sp=2**r.uniform(-wide,wide)
    n=int((len(x)-1)/sp);x=np.interp(np.arange(n)*sp,np.arange(len(x)),x);t=np.arange(n)/SR
    if k=='kick' and r.random()<.3:   # an open, undamped bass drum: a long low tone under the beater sound
        f=r.uniform(48,125);e=np.exp(-t/r.uniform(.05,.28))*(1-np.exp(-t/.002));z=np.sin(2*np.pi*(f*t+r.uniform(0,.9)*.03*(1-np.exp(-t/.03))*f/60)+r.uniform(0,.6))*e;x=x*r.uniform(.25,1)+z*r.uniform(.4,1)
    a=r.uniform(.05,.28);low=lfilter([a],[1,a-1],x);x=low+(x-low)*2**r.uniform(-1.6,1.29)
    if r.random()<.4:x=x*np.exp(-r.uniform(0,4.9)*t)
    p=np.abs(x).max()+1e-9;x=x/p;return x.astype('f4'),int(np.argmax(np.abs(x[:9600])>.1))
def scene(seed):
    r=np.random.default_rng(seed);n=int(SR*r.uniform(4,7))//480*480;y=np.zeros(n,'f4');ev=[];kit=r.choice(load.g[r.choice(load.fam,p=load.w)])
    def bank(k):
        b=kit if r.random()<.85 else r.choice(load.g[r.choice(load.fam,p=load.w)])
        while (b,k) not in A.BY or k=='cymbals' and len(A.BY[(b,k)])<3:b=r.choice(load.g[r.choice(load.fam,p=load.w)])
        return A.BY[(b,k)]
    own={k:bank(k) for k in('kick','snare','cymbals')}
    def put(i,t,g,melodic=False):
        x,on=tone(i,r,melodic);a=int(t*SR)-on;b=max(0,-a);m=min(n-max(a,0),len(x)-b)
        if m>0:y[max(a,0):max(a,0)+m]+=g*x[b:b+m]
    mode=r.choice(['cluster','dense','sparse','nodrum','ring'],p=[.34,.22,.12,.07,.25]);level=r.uniform(.5,1,3)*np.array([1,.9,r.uniform(.25,.9)])
    def hit(k,t):
        if not .02<t<n/SR-.06:return
        idx=own[('kick','snare','cymbals')[k]]
        if k==2:
            long=[i for i in idx if A.S[i]['cat']=='long']
            if long and r.random()<(.75 if mode=='ring' else .35):idx=long
        quiet=k==1 and r.random()<.33
        if k==1:
            low=[i for i in idx if A.S[i]['vel']=='low'];idx=low if quiet and low else idx
        g=level[k]*2**r.uniform(-1.6,.4)*(2**r.uniform(-2.6,-.7) if quiet else 1);put(r.choice(idx),t,g);ev.append((round(float(t),4),int(k),1 if g>.03 else .3))
    if mode!='nodrum':
        dens={'cluster':r.uniform(.7,2.5),'ring':r.uniform(.7,2.2),'dense':r.uniform(3,7),'sparse':r.uniform(.3,.8)}[mode];t=r.uniform(.05,.7);last=[-9,-9,-9]
        while t<n/SR:
            which=[k for k in range(3) if r.random()<((.7,.6,.7) if mode in('cluster','ring') else (.4,.35,.6))[k]] or [r.integers(3)];sync=r.choice([0,0,.005,.01,.016,.022])
            for k in which:
                u=t+(r.uniform(-sync,sync) if sync else 0)
                if u-last[k]>(.08,.06,.05)[k]:hit(k,u);last[k]=u
            if mode=='ring' and r.random()<.6:
                u=t+r.uniform(.09,.35)
                if u-last[2]>.05:hit(2,u);last[2]=u
            t+=max(.06,r.exponential(1/dens) if mode!='dense' else r.uniform(.6,1.4)/dens)
    tom=[k for k in({b for b,q in A.BY if q=='tom'})]
    if r.random()<.3:   # toms, and sometimes claves, tambourine or cowbell: not one of our three drums
        i=A.BY[(kit,'tom')] if (kit,'tom') in A.BY else A.BY[(r.choice(sorted(tom)),'tom')];o=[j for j,s in enumerate(A.S) if s['kind']=='other'];t=r.uniform(.1,1.5)
        while t<n/SR-.05:
            put(r.choice(i if r.random()<.8 or not o else o),t,2**r.uniform(-2.2,.2));t+=r.choice([.1,.14,.2,.3,.6,1.2])*r.uniform(.8,1.3)
    if r.random()<(1 if mode=='nodrum' else .6):
        amp=r.uniform(.08,.8)
        for f in r.choice(['bass','guitar','piano','synth','plucked','mallet','bowed','pizzicato','spiccato','tremolo'],size=r.integers(1,4),p=[.3,.12,.15,.08,.07,.05,.07,.06,.05,.05]):
            t=r.uniform(0,.4)
            while t<n/SR:
                for _ in range(r.integers(1,4) if f in('piano','guitar') else 1):put(r.choice(A.NOTE[f]),t,amp*r.uniform(.4,1),True)
                t+=r.choice([.125,.18,.25,.35,.5,.7,1.])*r.uniform(.8,1.2)
                if ev and r.random()<.12:t=max(0,ev[r.integers(len(ev))][0]+r.uniform(-.045,.04))
                if r.random()<.02:break
    c=r.uniform(.1,.98);y+=lfilter([c],[1,c-1],(r.random(n)-.5)*10**r.uniform(-5.3,-2.4)).astype('f4');w=r.uniform(.01,.3)
    for d,g in ((r.uniform(.004,.045),w),(r.uniform(.05,.134),-.57*w)):d=int(d*SR);z=y.copy();z[d:]+=g*y[:-d];y=z
    p=np.abs(y).max()+1e-9
    if r.random()<.45:y=np.tanh(y/p*r.choice([.28,.63,1.16,2.1])*1.5)
    return y,sorted(ev),str(kit),str(mode)
def job(a):
    from data import enc
    global HIGH
    d,seeds,HIGH=a;load(d);out=[]
    for s in seeds:y,ev,kit,mode=scene(s);out.append((enc(y,SR),ev,dict(src='scene2',kit=kit,mode=mode)))
    return out
if __name__=='__main__':
    from data import shard
    d,h,seed=sys.argv[1],float(sys.argv[2]),int(sys.argv[3]);N=int(h*3600/5.5);high=len(sys.argv)>4;shard(Path(d),'scenes-c' if high else 'scenes-b',[(d,range(seed+i,seed+min(i+32,N)),high) for i in range(0,N,32)],job,1)
