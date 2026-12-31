"""Cutoffs under the WHOLE.md rule, and T7 strict beside them.
usage: whole.py ROOT RUN [OUT.t7]   env SONGS=.8 share of T7 strict's false hits allowed on the three new panels"""
import sys,os,json,hashlib,numpy as np,torch
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import choose
from develop import Dev,PANELS
from export import pack
SONGS=float(os.environ.get('SONGS','.8'));torch.set_num_threads(int(os.environ.get('OMP_NUM_THREADS','1')));root,name=sys.argv[1:3];d=Dev(root,'pack-song',2,tail=10)
w=np.array([next(j for j,p in enumerate(PANELS) if i['set'].startswith(p)) for i in d.items]);sums=lambda c:np.stack([c[w==j].sum(0) for j in range(len(PANELS))]);false=lambda c:c[...,1]-c[...,0]
mix,neu,ctl,new=0,2,[3,4,5],[7,8,9]
R6=sums(d.count([i['t6'] for i in d.items]));net,A=choose.restore(root,'fin-a');STRICT=[-.28125,1.375,.90625];RS=sums(d.count(d.decode(d.activations(net,torch),STRICT)))
net,A=choose.restore(root,name);acts=d.activations(net,torch)
F=lambda t:200*t[...,0]/np.maximum(t[...,1]+t[...,2],1)
def solve(C):
    """Every cutoff triple that meets the rule, as (score, index triple)."""
    n=len(choose.GRID);ok=[false(C[k,:,mix])<=.5*false(R6[mix,k]) for k in range(3)];ok[0]&=C[0,:,mix,0]/C[0,:,mix,2]>=R6[mix,0,0]/R6[mix,0,2]
    T=lambda j:C[0,:,None,None,j]+C[1,None,:,None,j]+C[2,None,None,:,j]
    P={j:T(j) for j in [mix,neu]+ctl+new};h=sum(P[j] for j in ctl);good=ok[0][:,None,None]&ok[1][None,:,None]&ok[2][None,None,:]
    good&=(false(P[neu])<=.75*false(R6[neu]).sum())&(false(h)<=.75*false(R6[ctl]).sum())&(h[...,3]<=5)
    good&=sum(false(P[j]) for j in new)<=SONGS*false(RS[new]).sum()
    for j in new:good&=false(P[j])<=false(RS[j]).sum()
    s=np.where(good,np.mean([F(P[j]) for j in [mix,neu]+new],0),-1);return s
def show(label,R):
    """R: panel x drum x (matched, called, wanted)"""
    for n,j in (('mix',mix),('neuro',neu),('control',ctl),('slakh',7),('star',8),('perc',9)):
        t=R[j].sum(0) if isinstance(j,list) else R[j];print('  '+label.ljust(10),n.ljust(8),'false',int(false(t).sum()),false(t).astype(int).tolist(),'F1 %.1f'%F(t.sum(0)),'found',[round(100*x[0]/max(1,x[2]),1) for x in t])
if __name__=='__main__':
    choose.GRID=np.arange(-88,97,4)/32;C=choose.curves(d,acts,[0,1,2]);s=solve(C);print(name);show('T6',R6);show('T7 strict',RS)
    if s.max()<0:
        g=[int(np.argmax(false(C[k,:,mix])<=.5*false(R6[mix,k]))) for k in range(3)];show('no cutoffs',np.stack([C[k,g[k],:,:3] for k in range(3)],1));print('  limits: kicks found',round(100*R6[mix,0,0]/R6[mix,0,2],1),'neuro',.75*false(R6[neu]).sum(),'control',.75*false(R6[ctl]).sum(),'new',SONGS*false(RS[new]).sum());sys.exit()
    c=[choose.GRID[i] for i in np.unravel_index(s.argmax(),s.shape)];choose.GRID=np.arange(-6,7)/32;C=choose.curves(d,[a-np.array([c]) for a in acts],[0,1,2]);s=solve(C);top=np.argwhere(s>=s.max()-.05);g=top[np.abs(top-top.mean(0)).sum(1).argmin()]
    cuts=[float(c[k]+choose.GRID[g[k]]) for k in range(3)];show('this',np.stack([C[k,g[k],:,:3] for k in range(3)],1));print('  score %.2f'%s[tuple(g)],'cuts',cuts,'T7 strict scores %.2f'%np.mean([F(RS[j].sum(0)) for j in [mix,neu]+new]),flush=True)
    if len(sys.argv)>3:
        with torch.no_grad():b,i=pack(net,cuts,'song')
        open(sys.argv[3],'wb').write(b);print(i,hashlib.sha256(b).hexdigest())
