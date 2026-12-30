"""Check the timing of E-GMD labels against the sound and store one fixed shift per recording."""
import os
for k in ("OPENBLAS_NUM_THREADS","OMP_NUM_THREADS","MKL_NUM_THREADS"):os.environ[k]="1"   # 4 processes, 4 cores
import sys,json
from pathlib import Path
from multiprocessing import Pool
import numpy as np,soundfile as sf,mido
MAP={36:0,35:0,38:1,40:1,37:1,39:1,**{k:2 for k in (42,22,46,26,44,49,55,57,52,51,59,53)}}
def notes(p):
    t=0;out=[]
    for m in mido.MidiFile(p):
        t+=m.time
        if m.type=='note_on' and m.velocity>0:out.append((t,m.note,m.velocity))
    return out
def lag(x,sr,times,rate=490):
    """How late the sound is against its labels, in seconds, and how well the two agree (0 to 1)."""
    hop=sr//rate if sr==44100 else 96;fps=sr/hop;n=len(x)//hop;w=np.square(np.diff(x,prepend=0)[:n*hop]).reshape(n,hop).mean(1);w=np.convolve(w,np.ones(2)/2,'same')
    e=np.log10(3e-4*np.quantile(w,.999)+w+1e-12);f=np.maximum(0,e-np.maximum(np.roll(e,3),np.roll(e,5)));f[:4]=0;r=f.copy();f=f-f.mean();h=np.zeros(n)
    i=np.round(np.asarray(times)*fps).astype(int);h[i[(i>=0)&(i<n)]]=1;h=np.convolve(h,[.5,1,.5],'same');m=1<<int(np.ceil(np.log2(2*n)))
    z=np.fft.irfft(np.fft.rfft(f,m)*np.conj(np.fft.rfft(h,m)),m);lags=np.arange(-50,51);c=z[lags];b=int(np.argmax(c))
    return lags[b]/fps,float(c[b]/(np.linalg.norm(h)*np.linalg.norm(f)+1e-9)),r,fps
def one(a):
    D,r=a
    x,sr=sf.read(D/'egmd'/r['wav'],dtype='float32')
    x=x if x.ndim==1 else x.mean(1);assert sr==44100;hop=90   # 490 frames a second, a whole number of samples
    n=len(x)//hop;w=np.square(np.diff(x,prepend=0)[:n*hop]).reshape(n,hop).mean(1);w=np.convolve(w,np.ones(2)/2,'same');e=np.log10(3e-4*np.quantile(w,.999)+w)
    f=np.maximum(0,e-np.maximum(np.roll(e,3),np.roll(e,5)));f[:4]=0;f-=f.mean()
    v=notes(D/'egmd'/r['mid']);h=np.zeros(n)
    for t,k,vel in v:
        i=int(round(t*490))
        if i<n and vel>25:h[i]=1
    h=np.convolve(h,[.5,1,.5],'same')
    m=1<<int(np.ceil(np.log2(2*n)));z=np.fft.irfft(np.fft.rfft(f,m)*np.conj(np.fft.rfft(h,m)),m)
    lags=np.arange(-100,101);c=z[lags]
    b=int(np.argmax(c));return dict(wav=r['wav'],kit=r['kit_name'],shift=lags[b]/490,peak=float(c[b]/(np.linalg.norm(h)*np.linalg.norm(f)+1e-9)),notes=len(v),level=float(np.abs(x).max()))
if __name__=='__main__':
    D=Path(sys.argv[1]);P=json.loads((D/'egmd/pick.json').read_text())
    with Pool(4) as p:R=p.map(one,[(D,r) for r in P],chunksize=8)
    json.dump({r['wav']:r for r in R},open(D/'egmd/align.json','w'))
    s=np.array([r['shift'] for r in R])*1000;q=np.array([r['peak'] for r in R])
    print('shift ms percentiles 1 5 25 50 75 95 99',np.percentile(s,[1,5,25,50,75,95,99]),'| peak',np.percentile(q,[1,5,25,50]).round(2))
    print('beyond 20 ms from the median:',np.mean(abs(s-np.median(s))>20).round(3),'silent',sum(r['level']<.01 for r in R),'weak match',np.mean(q<.2).round(3))
