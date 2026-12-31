"""Development panels, never a reserve or MDB. Shared by training and ablations."""
import json,glob,os,numpy as np
from events import pick,matched,f1,clock,SEP,SLOPE,GAP
T6CUT=None
PANELS=('mix','drumless','neuro','probe-first','probe-broad','probe-noise','probe-rung','slakh','star','perc')
# Strict decoder: no hit within `tail` steps of 5 ms before the end.
closed=lambda c,n,tail:c[c<=2*n-tail] if tail else c
class Dev:
    def __init__(s,root,pack='pack',planes=2,gap=int(os.environ.get('GAP',GAP)),tail=0):
        ref={}
        for f in glob.glob(root+'/t6/t6-dev-*.json'):
            for r in json.load(open(f)):ref[(r['key'],r['at'])]=r
        s.items=[]
        for f in sorted(glob.glob(root+'/'+pack+'/*-dev-*.x')):
            key=os.path.basename(f)[:-2];meta=json.load(open(f'{root}/feat/{key}.json'));X=np.fromfile(f,'i1').reshape(-1,planes,40)
            for m in meta:
                r=ref.get((key,m['at']))
                if r is None:continue
                truth=[np.array(sorted(t for t,k,v in m['truth'] if k==c and v>=12)) for c in range(3)];soft=[np.array(sorted(t for t,k,v in m['truth'] if k==c and v<12)) for c in range(3)]
                s.items.append(dict(set=m['set'],kit=m['kit'],mode=m['mode'],x=X[m['at']:m['at']+m['n']],truth=truth,soft=soft,old=np.array(r['frames'],'i8'),cand=closed(clock(np.array(r['frames'],'i8'),m['n'],gap),m['n'],tail),p=np.array(r['p']).reshape(-1,3),t6=[np.array([t for k,t in r['events'] if k==c]) for c in range(3)],n=m['n'],truth_all=m['truth']))
    def activations(s,net,torch,zero=None):
        net.eval();out=[]
        with torch.no_grad():
            for it in s.items:
                x=torch.from_numpy(it['x'].astype('f4')/20)[None]
                if zero is not None:x[:,:,zero]=0
                out.append(net(x)[0].numpy().astype('f8'))
        return out
    def count(s,events,tol=.05):
        """rows: item x class x (matched, detected, reference, detected on soft contacts)"""
        c=np.zeros((len(s.items),3,3))
        for i,(it,ev) in enumerate(zip(s.items,events)):
            for k in range(3):
                e=ev[k];r=it['truth'][k];m=matched(r,e,tol);
                # A call on a contact below the audibility floor is neither right nor wrong.
                ex=0
                if len(it['soft'][k]) and len(e):ex=min(len(e)-m,matched(it['soft'][k],e,tol))
                c[i,k]=(m,len(e)-ex,len(r))
        return c
    def decode(s,acts,thr,sep=SEP,slope=SLOPE,classes=(0,1,2)):
        out=[]
        for it,a in zip(s.items,acts):
            ev=[None]*3
            for j,k in enumerate(classes):q,_=pick(a[:,j],it['cand'],thr[k],sep[k],slope);ev[k]=it['cand'][q]*.005
            for k in range(3):
                if ev[k] is None:ev[k]=it['t6'][k]
            out.append(ev)
        return out
    def table(s,c):
        out={}
        for p in PANELS:
            q=[i for i,it in enumerate(s.items) if it['set'].startswith(p)]
            if q:t=c[q].sum(0);out[p]=dict(f=round(f1(*t.sum(0)),2),per=[round(f1(*t[k]),1) for k in range(3)],fp0=int(sum(c[i,:,1].sum() for i in q if not s.items[i]['truth_all'])),ex=int((t[:,1]-t[:,0]).sum()))
        return out
