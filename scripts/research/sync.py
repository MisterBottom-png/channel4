"""Reconcile speed and lead-in of PD transfers with JAAH without consulting any beat times."""
from pathlib import Path
import numpy as np,json,sys
from scipy import signal,ndimage,optimize
import subprocess as sp
hop=2048/44100
def pitch(path):
 sr=11025
 x=np.frombuffer(sp.check_output(['ffmpeg','-v','error','-i',str(path),'-f','f32le','-ac','1','-ar',str(sr),'-']),np.float32)
 f,t,s=signal.stft(x,sr,nperseg=2048,noverlap=1536,nfft=4096)
 y=np.abs(s);m=(f>85)&(f<3350)
 k=f[m];y=y[m]
 diff=y>ndimage.maximum_filter1d(y,5,axis=0)*.999
 y=np.maximum(y-ndimage.gaussian_filter1d(y,5,axis=0)*.89,0)**.68*diff
 p=12*np.log2(k/440)
 a=np.angle((np.exp(2j*np.pi*p)*np.sum(y,axis=1)).sum())/(2*np.pi)
 b=12*np.arange(12)[:,None]/12
 mat=np.maximum(0,1-np.abs(((p-a-b+6)%12)-6))
 cs=(mat@y).T
 return cs,len(x)/sr
def norm(y):
 x=np.log1p(y/np.maximum(np.mean(y,axis=0),.00001))
 x=x-np.mean(x,axis=1,keepdims=True)
 x-=ndimage.gaussian_filter1d(x,10,axis=0)*.75
 return x/np.maximum(np.linalg.norm(x,axis=1,keepdims=True),.06)
def line(a,b,stretch,shift):
 u=stretch*np.arange(len(a))+shift
 k=np.clip(u.astype(int),0,len(b)-2);mix=(u-k)[:,None].clip(0,1)
 y=b[k]+mix*(b[k+1]-b[k])
 return np.sum(a*y,axis=1)
def sync(path):
 a=norm(np.loadtxt('jaah/features/'+path.stem+'.csv.gz',delimiter=',')[:,1:])
 q,total=pitch(path)
 b=norm(q)
 print(path,len(a),len(b),total,flush=True)
 # Single-scale coarse search for a globally consistent transfer across the take.
 best=(-2,)
 for s in np.linspace(.92,1.08,161):
  u=np.round(np.arange(len(a))*s).astype(int).clip(0,len(b)-1)
  z=b[u]
  prod=np.fft.fft2(np.pad(z,((0,len(a)),(0,0))))*np.fft.fft2(np.pad(a,((0,len(a)),(0,0)))).conj()
  sc=np.fft.ifft2(prod).real/len(a)
  sc[230:-230]=-3
  t,key=np.unravel_index(sc.argmax(),sc.shape)
  if sc[t,key]>best[0]:best=(sc[t,key],s,(t if t<len(a) else t-2*len(a))*s,int(key))
 val,rate,off,key=best
 b=np.roll(b,-key,axis=1)
 print('best',best,flush=True)
 # Use alternating 5-second windows for validation.
 ids=np.arange(len(a));train=(ids//108)%2==0
 def refine(rate,off,train):
  def loss(x):return -line(a,b,rate+x[0]/len(a),off+x[1])[train].mean()
  v=optimize.minimize(loss,[0.,0.],method='Powell').x
  return rate+v[0]/len(a),off+v[1]
 rate,off=refine(rate,off,train)
 residual=[];sc=[]
 for i in range(108,len(a)-107,216):
  d=[]
  for j in np.arange(-12,13):
   d.append(line(a[i:i+108],b,rate,off+i*rate+j).mean())
  k=int(np.argmax(d))
  p=(d[k+1]-d[k-1])/max(1e-8,2*(2*d[k]-d[k-1]-d[k+1])) if 0<k<len(d)-1 else 0
  residual.append(round((k-12+p)*hop*1000,1));sc.append(round(float(d[k]),3))
 ms=float(np.median(np.abs(residual)))
 score=float(np.mean(line(a,b,rate,off)[~train]))
 print('warp/sec',rate,off*hop,'score',score,'residual ms',ms,residual,'window',sc,flush=True)
 json.dump(dict(version=1,rate=rate,offset=off*hop,medianMs=ms,agreement=score,validationMs=residual,windowScores=sc),open(path.with_suffix('.timing.json'),'w'),indent=2)
if __name__=='__main__':
 for filename in sys.argv[1:] or ['pd/livery_stable_blues.ogg','pd/dippermouth_blues.flac']:
  sync(Path(filename))
