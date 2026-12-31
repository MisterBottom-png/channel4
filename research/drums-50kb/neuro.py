"""Sundrift Neurofunk: 16 made-by-ChatGPT drum & bass songs with exact labels, given by the project owner (a private zip, not in this repo).
N01-N12 are for training, N13-N14 for checking, N15-N16 only for the final test. U01-U03 have no labels and are not used.
usage: python neuro.py DATA variants     make 4 new versions of each training song with the owner's own composer script
       python neuro.py DATA shards       features: training songs and versions -> shards/neuro, N13-N14 -> shards/neuro-dev"""
import os
for k in ("OPENBLAS_NUM_THREADS","OMP_NUM_THREADS","MKL_NUM_THREADS"):os.environ[k]="1"
import sys,json,subprocess
from pathlib import Path
from multiprocessing import Pool
import numpy as np,soundfile as sf
R=lambda D:D/'neuro/x/Sundrift-Neurofunk'
def parts(root,s):
    """Three drum tracks and the music bed, rebuilt exactly from the hit list and the kit sounds. 48 kHz mono, -1 to 1."""
    m=json.loads((root/f'annotations/{s}/labels.json').read_text());x,sr=sf.read(root/f'songs/{s}.flac',dtype='int16');assert sr==48000;x=x.astype('i4')
    with np.load(root/f'kits/{s}.npz',allow_pickle=False) as z:bank={k:z[k].astype('i8') for k in z.files}
    d=np.zeros((3,*x.shape),'i4')
    for e in m['actors']:y=(bank[e['voice']][:,None]*np.array(e['gain_q15'],'i8')+16384)//32768;d[e['kind'],e['sample']:e['sample']+len(y)]+=y.astype('i4')
    bed=x-d.sum(0);return m,(d.mean(2)/32768).astype('f4'),(bed.mean(1)/32768).astype('f4')
def one(a):
    from data import enc
    root,s,tag,seed,test=a;m,d,b=parts(root,s);r=np.random.default_rng(seed);n=len(b)//480*480;d=d[:,:n];b=b[:n];out=[]
    # very quiet ghost snares count, but less: some can not be heard under a kick
    ev=lambda on=(1,1,1),g=(1,1,1):sorted([(e['time'],e['kind'],1 if e['level']*g[e['kind']]>.09 or not e['weak'] else .4) for e in m['actors'] if on[e['kind']] and e['time']<n/48000])
    q=dict(song=s,kit=tag+s,src='neuro');A=lambda x,e,p:out.append((enc(x,48000),e,dict(part=p,**q)))
    A(d.sum(0)+b,ev(),'mix')
    if test:return out
    A(d.sum(0),ev(),'drums');A(b,[],'none')
    for j in range(2):   # new balance, sometimes with one drum taken out
        g=10**(r.uniform(-7,5,3)/20);on=[1,1,1]
        if r.random()<.6:on[int(r.integers(3))]=0
        A((d*g[:,None]*np.array(on)[:,None]).sum(0)+b*10**(r.uniform(-6,3)/20),ev(on,g),'remix')
    return out
def make(a):root,out,i,v=a;subprocess.run([sys.executable,'-I',str(root/'tools/compose.py'),str(out),str(i),'--variant',str(v)],check=True,stdout=subprocess.DEVNULL)
if __name__=='__main__':
    D=Path(sys.argv[1]);S=json.loads((R(D)/'splits.json').read_text())
    if sys.argv[2]=='variants':
        with Pool(4) as p:p.map(make,[(R(D),D/f'neuro/v{v}',int(s[1:]),v) for v in range(1,5) for s in S['train']],chunksize=1)
    else:
        from data import shard
        J=[(R(D),s,'',i,0) for i,s in enumerate(S['train'])]+[(D/f'neuro/v{v}',s,f'v{v}',v*100+i,0) for v in range(1,5) for i,s in enumerate(S['train']) if (D/f'neuro/v{v}/songs/{s}.flac').exists()]
        shard(D,'neuro',J,one,1);shard(D,'neuro-dev',[(R(D),s,'',0,1) for s in S['validation']],one,1)
