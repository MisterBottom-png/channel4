"""Independent recording check. Acoustic repetition is not a tempo label.
Read with local ffmpeg. Never store decoded samples, file paths or hashes."""
import pathlib, subprocess, sys, json
import numpy as np
from scipy import signal
from scipy.ndimage import maximum_filter1d, median_filter

def periodicity(p):
    data = subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(p),'-vn','-ar','24000','-ac','1','-f','f32le','-'])
    y=np.frombuffer(data,'<f')
    pad=np.pad(y,(480,480))
    n=1+len(y)//120
    bins=np.array([1,5,16,52,170,470])
    attack=np.zeros((n,len(bins)-1))
    w=np.hanning(960)
    for a in range(0,n,600):
        b=min(n,a+600)
        f=np.abs(np.fft.rfft(w*np.lib.stride_tricks.sliding_window_view(pad,960)[a*120:b*120:120],axis=1))
        z=np.log1p(f*6)
        df=np.maximum(0,z-np.maximum(np.roll(z,2,axis=0),np.roll(z,1,axis=0)))
        df[:2]=0
        for i,(l,h) in enumerate(zip(bins,bins[1:])):
            attack[a:b,i]=df[:,l:h].mean(axis=1)
    attack=np.maximum(0,attack-median_filter(attack,(19,1)))
    attack/=np.maximum(1e-6,np.quantile(attack,.99,axis=0))
    def acorr(x):
        x=x-x.mean(axis=0)
        f=np.fft.rfft(x,2*len(x),axis=0)
        ac=np.fft.irfft(np.abs(f)**2,axis=0)[:min(1200,len(x))]
        ac/=np.maximum(ac[0],.0001)
        return ac
    def best(x,count=6):
        m=np.flatnonzero((maximum_filter1d(x,11)==x)&(np.arange(len(x))>=28)&(x>.05))
        idx=m[np.argsort(-x[m])[:count]]
        peaks=[]
        for i in idx:
            j=float(i)
            if i+1<len(x):
                a,b,c=x[i-1:i+2]
                j+=.5*(a-c)/(a-2*b+c-1e-15)
            peaks.append(dict(lagMs=round(j*5,2),bpm=round(12000/j,2),strength=round(float(x[i]),4)))
        return peaks
    ac=acorr(attack)
    segments=[]
    for a in range(0,n-1600,3200):
        b=min(n,a+3200)
        seg=acorr(attack[a:b])
        segments.append(dict(start=a/200,end=b/200,peaks=best(seg.mean(1))))
    return dict(duration=len(y)/24000,all=best(ac.mean(1),15),bands=[best(x,6) for x in ac.T],segments=segments)
if __name__=='__main__':
    rows=[periodicity(pathlib.Path(f)) for f in sys.argv[2:]]
    with open(sys.argv[1],'x') as out:
        json.dump(rows,out)
    for row in rows:
        print(row['duration'],row['all'][:5])
