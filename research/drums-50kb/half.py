"""The same development sounds once more, read 5 ms later, so a file can be run twice and averaged. usage: python half.py DATA"""
import os
for k in ("OPENBLAS_NUM_THREADS","OMP_NUM_THREADS","MKL_NUM_THREADS"):os.environ[k]="1"
import sys,json
from pathlib import Path
import numpy as np,soundfile as sf
import front
def join(p,q):
    """p: answers of the normal run, q: answers of the run that starts 5 ms later. Average on the normal clock."""
    z=np.zeros_like(p);n=min(len(p),len(q));z[:n]+=q[:n]/2;z[1:n]+=q[:n-1]/2;z[0]+=q[0]/2;return (p+z)/2
def enc2(x,sr):
    b=front.bands(x,sr);c=front.bands(np.concatenate([x[sr//200:],np.zeros(sr//200,'f4')]),sr);f=lambda v:np.clip(np.round(front.squash(v,front.level(b))*220),0,255).astype('u1').transpose(1,0,2);return f(c)
if __name__=='__main__':
    D=Path(sys.argv[1]);from evalu import Dev
    d=Dev(D);out={}
    for i,s,m in d.rows:
        if m=='none':x=np.load(D/'wav'/f'{s}-nodrums.npy');sr=48000
        else:x,sr=sf.read(D/'MDBDrums/MDB Drums/audio'/(f'drum_only/MusicDelta_{s}_Drum.wav' if m=='Drum' else f'full_mix/MusicDelta_{s}_MIX.wav'),dtype='float32')
        x=front.mono(x)
        if m=='none':
            import soxr;x=soxr.resample(x,48000,44100);sr=44100
        z=enc2(x,sr)[:d.m.n[i]];a=d.m.x[d.m.a[i]:d.m.a[i]+d.m.n[i]];print(s,m,len(z),d.m.n[i],'same sound',round(float(np.corrcoef(z[:-1].ravel(),a[:len(z)-1].ravel())[0,1]),3));out[f'{s}|{m}']=z
    for n in('add-dev','kit-dev'):
        C=json.loads((D/f'clips/{n}.json').read_text());X=np.memmap(D/f'clips/{n}.i16','<i2',mode='r');h=d.clips[n];z=[enc2(X[c['offset']:c['offset']+c['n']].astype('f4')/32767,48000) for c in C];assert [len(v) for v in z]==list(h.n);out[n]=np.concatenate(z)
    np.savez(D/'shards/half.npz',**out)
