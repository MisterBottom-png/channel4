"""Does running the same file more than once with small changes to the sound help? Costs no bytes, only time.
usage: python twice.py DATA RUN SEED"""
import sys,json
import numpy as np,torch,soundfile as sf,evalu,front
from net import load
from pathlib import Path
from multiprocessing import Pool
D,R,S=Path(sys.argv[1]),sys.argv[2],sys.argv[3];FO=json.loads(Path('folds.json').read_text())['folds']
def one(a):
    s,i=a;torch.set_num_threads(1);net,_,_=load(f'{D}/runs/{R}/fold{i}-{S}.bin');h=evalu.Shard(D,'mdb');o={}
    for m,f in(('Drum',f'drum_only/MusicDelta_{s}_Drum.wav'),('MIX',f'full_mix/MusicDelta_{s}_MIX.wav')):
        x,sr=sf.read(D/'MDBDrums/MDB Drums/audio'/f,dtype='float32');x=front.mono(x);j=next(j for j,q in enumerate(h.meta) if q['song']==s and q['mix']==m);ev=h.ev[j]
        q=lambda b,g=1.:np.clip(np.round(front.squash(b)*g*220),0,255).astype('u1').transpose(1,0,2)
        b=front.bands(x,sr);b2=front.bands(x[sr//200:],sr);n=len(b[0]);lv=lambda db:np.clip(np.round(front.squash(b,front.level(b)*10**(db/20))*220),0,255).astype('u1').transpose(1,0,2)
        P=evalu.run(net,[q(b),q(b2),lv(4),lv(-4)]);p2=np.zeros_like(P[0]);z=P[1];k=min(n,len(z));p2[:k]+=z[:k]/2;p2[1:k]+=z[:k-1]/2;p2[0]+=z[0]/2
        fine=lambda p:np.stack([np.interp(np.arange(2*n)/2,np.arange(n),p[:,c]) for c in range(3)],1)
        A={'once':P[0],'half step':(P[0]+p2)/2,'levels':(P[0]+P[2]+P[3])/3,'all':(P[0]+p2+P[2]+P[3])/4}
        o[m]={k:(evalu.peaks(v),ev) for k,v in A.items()}
    return o
if __name__=='__main__':
    with Pool(2) as p:O=p.map(one,[(s,i) for i,f in enumerate(FO) for s in f],chunksize=1)
    for k in('once','half step','levels','all'):
        r=[]
        for m in('Drum','MIX'):
            t=evalu.table([o[m][k] for o in O]);c=np.array([t[int(np.argmax(200*t[:,q,2]/np.maximum(1,t[:,q,0]+t[:,q,1]))),q] for q in range(3)]);r.append(round(float(evalu.F(c)),2))
        print(k,'drum_only',r[0],'full_mix',r[1],'(best cutoffs per test)')
