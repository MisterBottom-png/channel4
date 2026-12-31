"""NumPy twin of lens.ts. parity.mjs checks both against each other."""
import numpy as np
HOP,SIZE,BANDS,PLANES=480,1024,40,2
FLOOR,REACH=2.**-9,150
def _edges():
    e=list(range(1,12));n=BANDS-10
    for k in range(1,n+1):e.append(max(e[-1]+1,int(np.floor(11*(352/11)**(k/n)+.5))))
    return np.array(e)
EDGES=_edges()
WIN=(.5-.5*np.cos(2*np.pi*np.arange(SIZE)/SIZE)).astype('f4')
def bands(x,block=4096):
    """x mono (n,) or stereo (n,2). Returns frames x BANDS magnitudes."""
    x=np.asarray(x,'f4');x=x[:,None] if x.ndim==1 else x
    n=int(np.ceil(len(x)/HOP));pad=np.zeros((n*HOP+2*SIZE,x.shape[1]),'f4');pad[SIZE//2:SIZE//2+len(x)]=x
    out=np.zeros((n,BANDS),'f4')
    for a in range(0,n,block):
        b=min(n,a+block);ix=np.arange(a,b)[:,None]*HOP+np.arange(SIZE)
        p=0
        for c in range(x.shape[1]):p=p+np.abs(np.fft.rfft(pad[ix,c]*WIN,axis=1))**2
        cs=np.concatenate([np.zeros((b-a,1)),np.cumsum(p,1,dtype='f8')],1)
        e=(cs[:,EDGES[1:]]-cs[:,EDGES[:-1]])/(np.diff(EDGES)*x.shape[1])
        out[a:b]=np.sqrt(np.maximum(e,0))/SIZE*4
    return out
def texture(x,block=4096):
    """Ablation only. Peak-to-mean power inside each band: near zero bits for
    one-bin bands, small for broadband noise, large for a lone partial."""
    x=np.asarray(x,'f4');x=x[:,None] if x.ndim==1 else x;n=int(np.ceil(len(x)/HOP));pad=np.zeros((n*HOP+2*SIZE,x.shape[1]),'f4');pad[SIZE//2:SIZE//2+len(x)]=x;out=np.zeros((n,BANDS),'f4')
    for a in range(0,n,block):
        b=min(n,a+block);ix=np.arange(a,b)[:,None]*HOP+np.arange(SIZE);p=sum(np.abs(np.fft.rfft(pad[ix,c]*WIN,axis=1))**2 for c in range(x.shape[1]))+1e-9
        q=p[:,EDGES[0]:EDGES[-1]];at=EDGES[:-1]-EDGES[0];out[a:b]=np.log2(np.maximum.reduceat(q,at,axis=1)/(np.add.reduceat(q,at,axis=1)/np.diff(EDGES)))
    return out
MODES=dict(whole=0,mean=REACH,song=510)
def planes(mag,how='mean'):
    """how: 'whole' one level per recording, 'song' one per band and recording,
    'mean' moving band mean, 'peak' moving band maximum (ablation only)."""
    n=len(mag);rms=np.sqrt((mag.astype('f8')**2).mean(1))
    loud=np.sort(rms)[min(n-1,int(.95*n))];lev=np.log2(mag.astype('f8')+loud*FLOOR+1e-12);x=np.zeros((n,PLANES,BANDS),'f4')
    if how=='whole':ref=lev.mean()
    elif how=='song':ref=lev.mean(0)
    elif how=='peak':
        from scipy.ndimage import maximum_filter1d
        ref=maximum_filter1d(lev,2*REACH+1,axis=0,mode='nearest')-3
    else:cs=np.concatenate([np.zeros((1,BANDS)),np.cumsum(lev,0)]);t=np.arange(n);hi=np.minimum(n,t+REACH+1);lo=np.maximum(0,t-REACH);ref=(cs[hi]-cs[lo])/(hi-lo)[:,None]
    x[:,0]=(lev-ref)*.5
    q=np.pad(lev,((0,0),(1,1)),mode='edge');m=np.maximum(np.maximum(q[:,:-2],q[:,2:]),lev)
    x[2:,1]=np.maximum(0,lev[2:]-m[:-2])*.5
    return x
