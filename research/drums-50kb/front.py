"""Sound front end of the new detector (plain code, no learned numbers).
100 frames per second. Two short spectra per frame: a 43 ms window and an 11 ms window,
each squeezed to 72 bands from 30 Hz to 17 kHz. Level is set by the 98th percentile of
the file, so overall loudness does not matter. Works at 44.1 and 48 kHz without resampling."""
import numpy as np,torch
BANDS=72;FPS=100;CH=2;LEVEL=1500.;TOP=np.log10(1+LEVEL)
_cache={}
def bank(sr,nfft):
    """Triangles spaced evenly on a log scale, at least one bin wide."""
    edges=np.geomspace(30,17000,BANDS+2);f=np.arange(nfft//2+1)*sr/nfft;d=sr/nfft
    w=np.zeros((BANDS,len(f)),'f4')
    for i in range(BANDS):
        a,c,b=edges[i:i+3];a=min(a,c-d);b=max(b,c+d)
        w[i]=np.maximum(0,np.minimum((f-a)/(c-a),(b-f)/(b-c)))
    return w/w.sum(1,keepdims=True)
def setup(sr):
    if sr not in _cache:
        r=[]
        for ms in (2048/48,512/48):
            n=int(round(sr*ms/1000));nfft=2048 if n>512+64 else 1024
            win=torch.hann_window(n,periodic=False);win=win/win.sum()
            r.append((n,nfft,win,torch.tensor(bank(sr,nfft))))
        _cache[sr]=r
    return _cache[sr]
def bands(x,sr):
    """x: mono float array. Returns linear band levels (2, frames, 72). Frame t is centred on t/100 s."""
    x=torch.as_tensor(np.asarray(x,'f4'));hop=sr//FPS;assert sr%FPS==0
    n=int(np.ceil(len(x)/hop));out=torch.zeros(CH,n,BANDS)
    for c,(w,nfft,win,B) in enumerate(setup(sr)):
        y=torch.nn.functional.pad(x,(w//2,w//2+hop))
        for a in range(0,n,6000):
            m=min(n,a+6000);seg=y[a*hop:(m-1)*hop+w].unfold(0,w,hop)*win
            out[c,a:m]=torch.fft.rfft(seg,nfft).abs()@B.T
    return out.numpy()
def level(b):
    """Loudness reference of a file: 98th percentile of the summed long-window spectrum."""
    return max(1e-7,float(np.quantile(b[0].sum(1),.98)))
def squash(b,ref=None):
    """Log compression to 0..about 1.1"""
    ref=level(b) if ref is None else ref
    return np.log10(1+LEVEL*b/(ref/8))/TOP
def mono(x):
    return x if x.ndim==1 else x.mean(1)
