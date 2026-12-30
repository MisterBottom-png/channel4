"""Check training labels with a detector that never saw them: F1 per source and kit. A kit with a very low score may have wrong labels.
usage: python audit.py DATA MODEL.bin SOURCE [seconds per item]"""
import sys,collections
import numpy as np,torch
from net import load
from pool import Shard
import evalu
torch.set_num_threads(1);D,b,src=sys.argv[1:4];net,_,_=load(b);S=Shard(D,src,lambda r:r.get('part','')!='none');r=np.random.default_rng(1);n=int(sys.argv[4]) if len(sys.argv)>4 else 20
by=collections.defaultdict(list)
for i in r.permutation(len(S.n)):
    k=(S.meta[i].get('part',''),str(S.meta[i].get('kit',S.meta[i].get('mix','')))[:32])
    if len(by[k])<(3 if len(sys.argv)<6 else int(sys.argv[5])):by[k].append(i)
C=[.5,.5,.5];tot=collections.defaultdict(lambda:np.zeros((3,3)));I=[(k,i) for k,v in by.items() for i in v];m=n*100
P=evalu.run(net,[S.x[S.a[i]+max(0,(S.n[i]-m)//2):S.a[i]+max(0,(S.n[i]-m)//2)+min(m,S.n[i])] for _,i in I])
for (k,i),p in zip(I,P):
    o=max(0,(S.n[i]-m)//2)/100;pk=evalu.peaks(p);ev=S.ev[i];ev=ev[(ev[:,0]>=o)&(ev[:,0]<o+len(p)/100)]
    for c in range(3):ref=np.sort(ev[(ev[:,1]==c)&(ev[:,2]>0),0].astype('f8')-o);e=pk[c][pk[c][:,1]>=C[c],0];tot[k][c]+=len(ref),len(e),evalu._match(ref,e,.05)
f=lambda c:[f'{200*q[2]/max(1,q[0]+q[1]):5.1f}' for q in c]
for k,c in sorted(tot.items(),key=lambda a:(a[0][0],200*a[1][:,2].sum()/max(1,a[1][:,:2].sum()))):print(f'{k[0]:6s}{k[1]:34s} F1 {200*c[:,2].sum()/max(1,c[:,:2].sum()):5.1f} kick/snare/cym',*f(c),'labels',c[:,0].astype(int),'found',c[:,1].astype(int))
