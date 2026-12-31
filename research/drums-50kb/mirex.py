"""Comparison with Solshine/tiny-drum-onset-detector, only on the 11 MDB songs of the MIREX 2017 test part.
Our copies for this table hear only the 8 MIREX training songs that are not in our own locked list. Cutoffs come from a two-way split of those 8.
usage: python mirex.py DATA train SIZE SEED [exp=.. steps=.. ft=..]    SIZE: k3 k10 k25 k50
       python mirex.py DATA test TINYDIR OUT.json [SIZE ...]      run once, after the freeze: some test songs are locked songs"""
import os
for k in ("OPENBLAS_NUM_THREADS","OMP_NUM_THREADS","MKL_NUM_THREADS"):os.environ[k]="1"
import sys,json,copy
from pathlib import Path
from multiprocessing import Pool
import numpy as np,torch
TEST='Beatles Country1 FreeJazz Gospel Grunge Hendrix LatinJazz ModalJazz Punk SpeedMetal SwingJazz'.split()
TRAIN='BebopJazz Disco FunkJazz FusionJazz Reggae Rock Rockabilly Shadows'.split();HALF=[TRAIN[::2],TRAIN[1::2]]
C=lambda a,b,c:[[a,5,3],[b,4,3],[c,3,2]]
V=lambda a,b,c,d:[[a,5,3],[b,3,1],[c,4,2],[d,4,2]];P10=[[2,2,1],[3,3,2],[6,3,4],[8,1,8]]
ARCH=dict(k3=dict(conv=[[4,5,3],[5,4,3],[5,3,2]],d=11,gru=[8]),k10=dict(conv=C(10,11,12),d=18,gru=[10],tcn=P10),k25=dict(conv=V(12,14,16,16),d=29,gru=[18],tcn=P10),k50=dict(conv=V(16,18,22,22),d=46,gru=[27],tcn=P10))
def train(D,size,seed,kv):
    from train import EXP,plan,backs,fit
    from pool import Mixer
    from net import Net,save,load
    import evalu
    torch.set_num_threads(1);torch.manual_seed(seed);out=D/'runs/mirex';out.mkdir(parents=True,exist_ok=True);E=EXP[kv.get('exp','kits2')];S=int(kv.get('steps',2400));FS=int(kv.get('ft',600));net=Net(ARCH[size])
    base=fit(net,Mixer(plan(D,E['pre'],TEST),backs(D,E['pre'],TEST),300,seed*7+1),S,.004,log=400);dev=evalu.Dev(D);so={};co=[]
    def step(hide,i):torch.manual_seed(seed*100+i);n=copy.deepcopy(base);return fit(n,Mixer(plan(D,E['ft'],hide),backs(D,E['ft'],hide),300,seed*1000+i),FS,.0015)
    for i,h in enumerate(HALF):q,_,_=load(save(step(TEST+h,i),None));so.update(dev.mdb(q,h));co.append(dev.clip(q))
    r=evalu.report(evalu.tables(so,co));b=save(step(TEST,9),out/f'{size}-{seed}.bin',r['cut']);assert len(b)<=dict(k3=3000,k10=10000,k25=25000,k50=50000)[size],len(b)
    json.dump(dict(r,bytes=len(b)),open(out/f'{size}-{seed}.json','w'));print('MIREX',size,seed,len(b),json.dumps(r))
def tiny(a):
    """The other detector exactly as in its example, one block of 512 samples after the other."""
    here,f=a;sys.path.insert(0,here)
    from drum_onsets import Analyzer
    import soundfile as sf
    x,sr=sf.read(f,dtype='float32');assert sr==48000;x=x.mean(1) if x.ndim==2 else x;A=Analyzer(sample_rate=sr);last=[0,0,0];o=[[],[],[]]
    for i in range(0,len(x)-512,512):
        A.feed(x[i:i+512])
        for k,n in enumerate(('kick','snare','hat')):
            c=A.onset_count(n)
            if c>last[k]:o[k].append((i+512)/sr);last[k]=c
    assert A.dropped==0;return Path(f).stem,o
def test(D,tdir,out,sizes):
    sys.argv=['final.py',str(D),'lib'];import final,score
    from net import load
    final.prepare([s for s in TEST if not (D/f'final/wav/songmix_{s}.wav').exists()],[]);N=[f'song{k}_{s}' for s in TEST for k in('drum','mix')];T={n:score.mdb_truth(D,n.split('_',1)[1]) for n in N};H={}
    with Pool(4) as p:
        H['tiny-drum-onset-detector']=dict(p.imap_unordered(tiny,[(tdir,str(D/f'final/wav/{n}.wav')) for n in N]))
        for s in sizes:
            for f in sorted((D/'runs/mirex').glob(s+'-*.bin')):H[f.stem]={n:h for n,h,_ in p.imap_unordered(final.job,[(f.read_bytes(),None,n) for n in N])}
    R={}
    for k,h in H.items():
        R[k]={}
        for t in('songdrum','songmix'):
            # the other detector always reports a little late, so it is also scored with the best fixed shift, in its favour
            best=None
            for sh in ([0,.005,.01,.015,.02] if k.startswith('tiny') else [0]):
                c=np.array([final.count(T[n],[[v-sh for v in q] for q in h[n]]) for n in N if n.startswith(t+'_')]);f=final.F(c.sum(0))
                if best is None or f>best['f1']:best=dict(f1=f,range=final.rng95(c,final.F),classes=[round(float(v),1) for v in score.prf(c.sum(0))[2]],shift=sh)
            best['f1']=round(best['f1'],1);R[k][t]=best
    Path(out).write_text(json.dumps(R,indent=1));print(json.dumps(R))
if __name__=='__main__':
    D=Path(sys.argv[1])
    if sys.argv[2]=='train':train(D,sys.argv[3],int(sys.argv[4]),dict(a.split('=') for a in sys.argv[5:]))
    else:test(D,sys.argv[3],sys.argv[4],sys.argv[5:] or list(ARCH))
