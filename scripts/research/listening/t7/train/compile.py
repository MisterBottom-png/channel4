"""Pack every rendered scene into one memory-mapped table shared by all runs.
int8 planes at 1/20 resolution, int8 targets: 1 hit, 0 none, -1 ignored.
Packs that know the other drums get a fourth column of targets in a file .o."""
import sys,os,json,glob,numpy as np
from multiprocessing import Pool
sys.path.insert(0,os.path.dirname(__file__))
import lens
S=20
def target(truth,n,K=3):
    y=np.zeros((n,K),'i1');t=np.arange(n)*.01
    for at,k,v in truth:
        if k>=K:continue
        a=max(0,int(at*100)-3);b=min(n,a+8);d=np.abs(t[a:b]-at);q=y[a:b,k]
        if v<12:q[(d<=.03)&(q==0)]=-1
        else:q[(d<=.0225)&(q!=1)]=-1;q[d<=.0075]=1
    return y
HOW=os.environ.get('LEVEL','mean')
def one(a):
    f,out=a;meta=json.load(open(f));x=np.fromfile(f[:-5]+'.f16','<f2').reshape(-1,lens.BANDS);tex=os.environ.get('TEX');X=np.empty((len(x),3 if tex else 2,lens.BANDS),'i1');Y=np.empty((len(x),4),'i1')
    for m in meta:
        s=slice(m['at'],m['at']+m['n']);z=lens.planes(np.maximum(0,2.**x[s].astype('f8')-2**-20),HOW);X[s,:2]=np.clip(np.round(z*S),-127,127);Y[s]=target(m['truth'],m['n'],4)
    if tex:X[:,2]=np.clip(np.round(np.fromfile(tex+'/'+os.path.basename(f)[:-5]+'.f16','<f2').reshape(-1,lens.BANDS)*S*.5),0,127)
    b=out+'/'+os.path.basename(f)[:-5];X.tofile(b+'.x')
    if any(k==3 for m in meta for _,k,_ in m['truth']):Y[:,3].tofile(b+'.o')
    Y[:,:3].tofile(b+'.y');return f,len(x)
if __name__=='__main__':
    src,out,pattern=sys.argv[1:4];os.makedirs(out,exist_ok=True);F=[f for f in sorted(glob.glob(src+'/'+pattern)) if not os.path.exists(out+'/'+os.path.basename(f)[:-5]+'.y')]
    with Pool(int(sys.argv[4]) if len(sys.argv)>4 else 2) as p:print(sum(n for _,n in p.imap_unordered(one,[(f,out) for f in F]))/360000,'h',len(F))
