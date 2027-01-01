"""Cutoffs under the SNARE.md rule. usage: snare.py ROOT RUN [OUT.t7]   env WHY=1 names the limits that block,
SECOND=1 uses the second form of the mix kick limit"""
import sys,os
from whole import *
panels=dict(mix=[0],neuro=[2],control=[3,4,5],slakh=[7],star=[8],perc=[9]);goal=('mix','neuro','slakh','star','perc')
SF={p:false(RS[j].sum(0)) for p,j in panels.items()};KF=lambda t:F(t[0])
SECOND=os.environ.get('SECOND')
def solve(C):
    at=lambda j,k:sum(C[k,:,i] for i in j);B=lambda v,k:v[(slice(None),None,None) if k==0 else (None,slice(None),None) if k==1 else (None,None,slice(None))];L={};s=0
    for p,j in panels.items():
        c=[at(j,k) for k in range(3)];t=sum(B(c[k],k) for k in range(3));L[p+' false kicks']=B(false(c[0])<=SF[p][0],0);L[p+' false hits']=false(t)<=SF[p].sum()
        if p=='control' or p=='mix' and not SECOND:L[p+' kick F1']=B(F(c[0])>=F(R6[j].sum(0)[0]),0)
        if p=='control':L['control F1']=F(t)>=95;L['drumless']=t[...,3]<=5
        if p in goal:s=s+(F(t)+B(F(c[1]),1))/2/len(goal)
    if SECOND:four=[panels[p] for p in('mix','neuro','slakh','star')];L['kick F1']=B(np.mean([F(at(j,0)) for j in four],0)>=np.mean([F(RS[j].sum(0)[0]) for j in four]),0)
    return L,s
def pick_best(C):
    L,s=solve(C);ok=np.broadcast_to(True,s.shape)
    for v in L.values():ok=ok&v
    return L,s,np.where(ok,s,-1)
if __name__=='__main__':
    choose.GRID=np.arange(-88,105,4)/32;C=choose.curves(d,acts,[0,1,2]);L,s,m=pick_best(C)
    base=np.mean([(F(RS[j].sum(0).sum(0))+F(RS[j].sum(0)[1]))/2 for p,j in panels.items() if p in goal])
    if m.max()<0 or os.environ.get('WHY'):
        for q in L:
            ok=np.broadcast_to(True,s.shape)
            for a,v in L.items():
                if a!=q:ok=ok&v
            b=np.where(ok,s,-1).max()
            if b>m.max()+.05:print('   without',q,round(float(b),2))
    if m.max()<0:print(name,'does not meet the rule');sys.exit()
    c=[choose.GRID[i] for i in np.unravel_index(m.argmax(),m.shape)];choose.GRID=np.arange(-6,7)/32;C=choose.curves(d,[a-np.array([c]) for a in acts],[0,1,2]);L,s,m=pick_best(C);top=np.argwhere(m>=m.max()-.05);g=top[np.abs(top-top.mean(0)).sum(1).argmin()]
    cuts=[float(c[k]+choose.GRID[g[k]]) for k in range(3)];print(name);show('T7 strict',RS);show('this',np.stack([C[k,g[k],:,:3] for k in range(3)],1));print('  score %.2f'%m[tuple(g)],'cuts',cuts,'T7 strict %.2f'%base)
    if len(sys.argv)>3:
        with torch.no_grad():b,i=pack(net,cuts,'song')
        open(sys.argv[3],'wb').write(b);print(i,hashlib.sha256(b).hexdigest())
