"""One validation decision over constrained per-label options. The 27
sensitivity checks factor by family because thresholding and suppression
are independent. For a required F score f use 2 TP - f (P + Y) >= 0.
The worst simultaneous perturbation of a sum is the sum of the three
independent minima. The locked JS evaluation enumerates all 27 again.
"""
from pathlib import Path
import numpy as np
import sys
from collection6 import dev,home,read,sha,store,locked
from measure6 import Y,CALL,HIT,NEG,WEAK,OVER,ALL,ABSENT,CLEAN,BASS

def safety(v,k):
    lo=lambda a:a.min(1)
    hi=lambda a:a.max(1)
    neg=lambda i:v[:,:,i,NEG]
    hit=lambda i:v[:,:,i,HIT]
    extra=lambda i:v[:,:,i,CALL]-hit(i)
    total=lambda i:v[:,:,i,CALL]+v[:,:,i,Y]
    dense=v[:,0,3]
    kit=v[:,:,2]
    first=lambda i:lo(2*hit(i)/total(i))
    tests=[first(0),first(1),lo(2*hit(2)-.85*total(2)),
            lo(2*hit(3)-.6573*total(3)),lo(hit(3)-.4*v[:,:,3,Y]),-hi(extra(3)),
            -hi(neg(6)),-hi(extra(6)-neg(6)),
            -hi(neg(0)),-hi(neg(1)),-hi(neg(2)),-hi(neg(3)),-hi(neg(4)),-hi(neg(5)),
            2*dense[:,HIT]-.6603*(dense[:,Y]+dense[:,CALL]),dense[:,HIT]-dense[:,CALL]]
    if k==1:
        tests+=[lo(kit[:,:,HIT]-.7938*kit[:,:,CALL]),lo(kit[:,:,HIT]-.75*kit[:,:,Y]),lo(v[:,:,6,WEAK])]
    else:tests+=[np.zeros(len(v))]*3
    return np.column_stack(tests)
threshold=np.array([.93*3,.90*3,0.,0.,0.,-122.,-36.,-173.,-1.,0.,-20.,-44.,-3.,-124.,0.,-81.,0.,0.,69.])

def score(s,ref,den):
    # Return the exact primary and tie-break statistics by configuration.
    # This retains the true / absent counterfactual match counts and
    # subgroup losses even when a combined result would conceal them.
    x=s[:,0]
    change=x[:,:,HIT]-ref[:,:,HIT]
    return np.column_stack([x[:,10:,ALL].sum(1),x[:,10:,CLEAN].sum(1),
        x[:,:,OVER].sum(1)/den,x[:,:,HIT].sum(1),x[:,:,CALL].sum(1)-x[:,:,HIT].sum(1),
        x[:,6,BASS],x[:,6,WEAK],x[:,10:,ABSENT].sum(1),
        change.min(1),np.minimum(change,0).sum(1),x[:,10:,ALL].min(1),x[:,10:,CLEAN].min(1)])

def labels(root,prefix,models,fold):
    controls=read(root/'prior-dev-results.json')
    proof=sha((root/'prior-dev-results.json').read_bytes())
    denom=np.array([sum(controls['sets'][key]['details']['50']['recalls'].get('concurrent',{}).get('positive',[0]*3)[k]
                               for key in dev) for k in range(3)])
    files={}
    for name in models:
        key,mode=(name.split('/') if '/' in name else [name,fold])
        file=prefix/(key+'-'+mode+'.json')
        info=read(file)
        assert info['verify']==proof and info['lock']==locked
        assert info['model']==sha((root/(key+'-head.json')).read_bytes())
        assert all(sha((home/i).read_bytes())==d for i,d in info['code'].items())
        entries={}
        for i,v in info['candidates'].items():
            k=int(i)
            p=np.asarray(v['points'],dtype='i8')
            assert p.shape==(v['eligible'],3,len(dev),10)
            tags=np.asarray(v['operations'])
            ok=safety(p,k)
            entries[k]=dict(value=p,tags=tags,ok=ok,stats=score(p,p[0:1,0],denom[k]),index=v['indices'])
        files[name]=dict(source=sha(file.read_bytes()),model=info['model'],classes=entries)
    return files

def leader(banks):
    for i,m in banks.items():
        if 0 not in m['classes']:continue
        row=m['classes'][0]
        for j in range(len(row['value'])):yield (i,j)
def select(banks):
    low=list(leader(banks))
    if not low:raise ValueError('Missing kick control')
    low=[pair for i,pair in enumerate(low) if pair[1]!=0 or i==0]
    reports={}
    for model,w in banks.items():
        if 1 not in w['classes']:continue
        a=w['classes'][1];b=w['classes'][2]
        combined=a['ok'][:,None,:]+b['ok'][None,:,:]-threshold
        j,k=np.indices(combined.shape[:2]).reshape(2,-1)
        scores=np.stack([a['stats'][j],b['stats'][k]],1)
        safe=0;best=None;legacy=None;guarded=None
        pairs=combined.reshape(len(j),-1)
        for group,g in low:
            u=banks[group]['classes'][0]
            m=np.flatnonzero(np.min(pairs+u['ok'][g],axis=1)>=-1e-10)
            safe+=len(m)
            if not len(m):continue
            base=u['stats'][g]
            valid=np.concatenate([np.broadcast_to(base,(len(m),1,len(base))),scores[m]],1)
            totals=valid.sum(1)
            # Guard kick counts on *all* panels and every nominal context.
            assert (valid[:,0,8]>=0).all()
            minimum=valid[:,:,0].min(1)
            wide=valid[:,:,2].min(1)
            true=valid[:,:,1].min(1)
            missed=valid[:,:,9].sum(1)
            declines=valid[:,:,8].min(1)
            guarantee=valid[:,:,10].min(1)
            bass=valid[:,0,5]
            # Primary, counterfactual, coverage, cost, bass and parsimony.
            # No test-set numbers or filenames enter these decisions.
            ranking=np.column_stack([minimum,true,guarantee,wide,missed,totals[:,0],totals[:,1],
                                 -totals[:,4],-bass,totals[:,3],totals[:,6],-int(g>0)*np.ones(len(m))])
            def update(current,mask):
                if not mask.any():return current
                subset=np.flatnonzero(mask)
                ranks=ranking[subset]
                order=np.lexsort(np.flip(ranks.T,axis=0))
                row=subset[order[-1]]
                v=ranking[row].tolist()
                if current and current['rank']>=v:return current
                h=m[row]
                return dict(banks=[group,model],decision=[g,int(j[h]),int(k[h])],rank=v,
                       point=[item['tags'][a0].tolist() for item,a0 in zip([u,a,b],[g,j[h],k[h]])],stats=valid[row].tolist())
            best=update(best,minimum>=0)
            legacy=update(legacy,g*np.ones(len(m))==0)
            # Look for no net loss of true calls in any separate panel,
            # and no new missing-drum alarms on the new matched controls.
            ok=(declines>=0)
            for item,opt in [(u,np.full(len(m),g)),(a,j[m]),(b,k[m])]:
                q=item['value']
                ok&=(q[opt,0,10:,ABSENT]<=q[0,0,10:,ABSENT]).all(1)
                ok&=(q[opt,0,10:,CLEAN]>=q[0,0,10:,CLEAN]).all(1)
            guarded=update(guarded,ok)
        assert best and legacy and guarded
        reports[model]=dict(selected=best,withoutKick=legacy,conservative=guarded,safe=int(safe),options=len(low)*len(j))
        def brief(d):
            v=np.array(d['stats'])
            return '/'.join(str(int(q)) for q in v[:,0])+' '+str(int(v[0,5]))+' '+str(int(v[1,6]))+' '+str(int(v[:,9].sum()))
        print(model,safe,brief(best),'kick frozen',brief(legacy),'guard',brief(guarded),flush=True)
    return reports

def run(root,folder,dest,mode,names):
    z=labels(root,folder,names,mode)
    r=select(z)
    def by(field):
        key=max(r,key=lambda k:r[k][field]['rank'])
        d=r[key][field]
        print(field,key,d['banks'][0],d['decision'],d['point'])
        return d
    chosen={k:by(k) for k in ['selected','withoutKick','conservative']}
    store(dest,dict(lock=locked,algorithm=sha((home/'choose6.py').read_bytes()),mode=mode,
        sources={k:v['source'] for k,v in z.items()},reports=r,chosen=chosen))
if __name__=='__main__':run(*map(Path,sys.argv[1:4]),sys.argv[4],sys.argv[5:])
