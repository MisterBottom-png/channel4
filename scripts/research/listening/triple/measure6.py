"""Count one class at a time for development. The game decoder and the
TypeScript maximum-cardinality minimum-cost scorer remain authoritative.
This fast search uses exactly their 50 ms tolerance and tie conventions.
"""
from pathlib import Path
import numpy as np
from numba import njit
from scipy.special import logit
from collection6 import Panel,dev,read,cuts,sha,store,home
# Columns in tr: (time, quiet snare, another class within .05, added hit)
# Per-output counts:
Y,CALL,HIT,NEG,WEAK,OVER,ALL,ABSENT,CLEAN,BASS=range(10)
# The model's absolute change in log odds is bounded.
MAXIMUM=5.5
def cuts3(k):
    return ((round(cuts[k]*100)+np.arange(-1,2))/100).astype('<f4').astype('f8')

class Score:
    def __init__(self,b,k):
        self.b=b;self.k=k
        n=b.n
        info=[];targets=[];bass=np.zeros(n)
        for tag,(a,e) in zip(b.rows,b.bounds,strict=True):
            gt=tag['truth']
            weak=[t['time'] for t in tag.get('actors',[]) if t['kind']==1 and t.get('weak')]
            mask=tag.get('mask',-1) if b.name in ('add-dev','kit-dev') else -1
            added=tag['added'][k]['time'] if mask>=0 else -2.
            before=len(targets)
            for x in sorted(t for kind,t in gt if kind==k):
                over=any(other!=k and abs(t-x)<=.0500001 for other,t in gt)
                targets.append([x,int(k==1 and x in weak),int(over),int(mask==7 and x==added)])
            info.append([a,e,before,len(targets),int(not gt),mask])
            if not k:
                # The nearest-excitation attribution in percussion/attacks.mjs.
                # Preserve the source array order at ties. Do not assign a
                # later bass a fault when a drum was closer.
                dist=np.full(e-a,.0500001)
                for t in tag.get('actors',[]):
                    d=np.abs(b.times[a:e]-t['time'])
                    near=d<dist
                    dist[near]=d[near]
                    bass[a:e][near]=int(t.get('family')=='bass' or (not t.get('family') and t['kind']==5))
        self.info=np.asarray(info,'i8')
        self.truth=np.asarray(targets,'f8').reshape(-1,4)
        self.centers=np.array([a['added'][k]['time'] if mask>=0 else -2. for a,mask in zip(b.rows,self.info[:,5])])
        p=b.p[:,k]
        l=np.log((p+1e-8)/(1-p+1e-8)).clip(-14,14)
        others=[a for a in range(3) if k!=a]
        a=b.p[:,others].max(1)
        near=np.maximum(a,.5+.5*b.z[:,[6+i for i in others]].max(1).astype('f8'))
        # A compact working set includes every proposal that could ever
        # cross even the permissive cutoff at maximum absolute gain.
        keep=l>=logit(cuts3(k)[0])-MAXIMUM-1e-5
        loc=np.r_[0,np.cumsum(keep)]
        self.info[:,:2]=loc[self.info[:,:2]]
        self.keep=np.flatnonzero(keep)
        self.cands=np.column_stack([b.times,p,l,.2*b.strength[:,k],a,near,bass,np.zeros(n)])[keep]
        valid=(self.info[:,0]!=self.info[:,1])|(self.info[:,5]>=0)
        self.info=self.info[valid]
        self.gap=[.070,.040,.026][k]
        self.max=max(1,int(np.diff(b.bounds,axis=1).max()))
        self.k0=(7^(1<<k))
        self.center=self.centers[valid]
        self.count=len(targets)
    def score(self,z,opt,cut=None):
        self.cands[:,7]=z[self.keep]
        return tests(self.info,self.center,self.cands,self.truth,self.gap,self.k0,self.count,self.max,
                     cuts[self.k] if cut is None else cut,np.ascontiguousarray(opt,dtype='f8'))

@njit(cache=True)
def tests(groups,centers,vals,truth,gap,denied,count,maxlen,cut,ops):
    # Multiplicity, chronological peak replacement, and matching run
    # separately for each label. No joint thresholding or hand-alignment.
    out=np.zeros((len(ops),10),dtype=np.int64)
    t=np.zeros(maxlen)
    v=np.zeros(maxlen)
    b=np.zeros(maxlen,np.int64)
    cost=np.zeros(maxlen+1)
    cnt=np.zeros(maxlen+1,np.int64)
    flags=np.zeros((maxlen+1,4),np.int64)
    absent=np.zeros(8,np.int64)
    threshold=np.log(cut/(1-cut))
    for j in range(len(ops)):
        hi,up,lo,down,gate,rate,mode=ops[j]
        r=out[j]
        r[0]=count
        absent[:]=0
        last=-1
        for g in range(len(groups)):
            start,end,a,h,no,mask=groups[g]
            n=0
            d0=centers[g]
            for i in range(start,end):
                tt,p,l,s,direct,near,low,hyp=vals[i]
                z=hyp-rate*l
                ctx=direct if gate<0 else near
                change=0.
                if up and z>hi and ctx>=abs(gate):
                    change=min(MAXIMUM,up*(z-hi))
                elif down and z<lo and (mode==0 or ctx>=abs(gate)):
                    change=max(-MAXIMUM,down*(z-lo))
                if change==0:
                    if p<cut:continue
                    response=p
                else:
                    if l+change<threshold:continue
                    response=1./(1.+np.exp(-(l+change)))
                q=response+s
                if n==0 or tt-t[n-1]>=gap:n+=1
                elif q<=v[n-1]:continue
                t[n-1]=tt;v[n-1]=q;b[n-1]=int(low)
            if mask>=0 and mask<=last:absent[:]=0
            last=mask
            if mask==denied:
                for i in range(n):
                    if abs(t[i]-d0)<=.0500001:absent[denied]=1
                r[7]+=absent[denied]
            if n==0:continue
            r[1]+=n
            for i in range(n):r[9]+=b[i]
            if no:
                r[3]+=n
                continue
            if a==h:continue
            # Fenwick chain. Record the quiet, overlap and central masks
            # from that winning path, and exclude matches from bass errors.
            cnt[:n+1]=0
            cost[:n+1]=0.
            left=0;right=0
            for m in range(a,h):
                x=truth[m,0]
                while left<n and t[left]<x-.0500001:left+=1
                if right<left:right=left
                while right<n and t[right]<=x+.0500001:right+=1
                for pos in range(right-1,left-1,-1):
                    q=pos
                    z0=0
                    while q>0:
                        if cnt[q]>cnt[z0] or (cnt[q]==cnt[z0] and cost[q]<cost[z0]):z0=q
                        q-=q&-q
                    y=cnt[z0]+1;err=cost[z0]+abs(x-t[pos])
                    q=pos+1
                    while q<=n:
                        if y>cnt[q] or (y==cnt[q] and err<cost[q]):
                            cnt[q]=y;cost[q]=err
                            for u in range(3):flags[q,u]=flags[z0,u]+int(truth[m,1+u])
                            flags[q,3]=flags[z0,3]+b[pos]
                        q+=q&-q
            q=n;z0=0
            while q>0:
                if cnt[q]>cnt[z0] or (cnt[q]==cnt[z0] and cost[q]<cost[z0]):z0=q
                q-=q&-q
            r[2]+=cnt[z0]
            r[4]+=flags[z0,0];r[5]+=flags[z0,1];r[6]+=flags[z0,2]
            if mask==7 and not absent[denied]:r[8]+=flags[z0,2]
            r[9]-=flags[z0,3]
    return out

zero=np.zeros((1,7))
def develop(root,cache):
    prior=read(root/'prior-dev-results.json')['sets']
    banks=[Panel(root,cache,name).annotate() for name in dev]
    allsets=[]
    for k in range(3):
        targets=[Score(b,k) for b in banks]
        for s in targets:
            p=prior[s.b.name]
            assert s.b.digest['target']==p['target']
            meta=p['details']['50']
            line=p['counts'][k]
            eq=[*line[:3],line[4],p['ghost'][0] if k==1 else 0,
                meta['recalls'].get('concurrent',{}).get('matched',[0,0,0])[k]]
            a=meta.get('extra')
            eq+=([a['triple'][f][k] for f in ('matched','hallucination','clean')] if a else [0]*3)
            eq+=[meta['confusion'].get('bass',{}).get('wrong',[0,0,0])[0] if k==0 else 0]
            s.expected=np.array(eq)
            results=s.score(np.zeros(s.b.n),zero)[0]
            assert np.array_equal(results,s.expected),(s.b.name,k,results,eq)
        allsets.append(targets)
    return banks,allsets

if __name__=='__main__':
    import sys
    banks,groups=develop(*map(Path,sys.argv[1:3]))
    for k,g in enumerate(groups):
        print('exact',k,len(g),sum(len(s.cands) for s in g),np.stack([i.expected for i in g]).sum(0))
