"""Measure the bottleneck for stress-development recovery at fixed policies.
No change to the calibration or the model. The number of unsafe competitors
is a proposal rank, not a count of the false calls after peak suppression.
"""
import numpy as np
from pathlib import Path
from lab50 import read,LOCK,sha,here,dev
from calibrate import flag,rows,export_csv
import sys
def trace(folder,dest,stems):
    fc=read(folder/'weak.json')
    assert fc['code']==sha((here/'weak.mjs').read_bytes()) and fc['fingerprint']==LOCK
    info=read(folder/'development/labels.json')
    assert fc['target']==info['inputs']['stress-dev']['digests']['target']
    policy={}
    for file in stems:
        batch=read(folder/(file+'.json'))
        assert batch['baseline']==LOCK
        for q in batch['selected']:
            if q['action']=='add' and q['k']==1:policy[q['head']]=q
    summaries=[]
    cases=[]
    for r,path,net,k,pred in rows(folder,policy):
        if k!=1:continue
        name=Path(path).name
        op=policy[name]
        assert op['digest']==net['digest']
        p=r['p'][:,k]
        values=pred+op['beta']*np.log((p+1e-8)/(1-p+1e-8)).clip(-14,14)
        clear=r['clear'][:,k]
        gate=flag(r,1)[op['gate']]
        good=r['good'][:,k]
        risk=clear&gate&~good
        confusers=np.sort(values[risk])
        assert confusers.max()<=op['threshold']-.125
        split={'all':lambda x:True,'alone':lambda x:not x['kick'] and not x['cymbal'],
               'kick':lambda x:x['kick'] and not x['cymbal'],'cymbal':lambda x:x['cymbal'] and not x['kick'],
               'both':lambda x:x['kick'] and x['cymbal']}
        for group,selector in split.items():
            v=[(j,x) for j,x in enumerate(fc['rows']) if selector(x)]
            s=dict(head=name,context=group,refs=len(v),found50=sum(q['hit50'] for i,q in v),
               found25=sum(q['hit25'] for i,q in v),missing50=0,proposed50=0,proposed25=0,
               room=0,covered=0,gate=0,score=0,eligible_no_risk=0)
            ranks=[]
            for j,q in v:
                if q['hit50']:continue
                s['missing50']+=1
                hits=q['candidates']
                if not hits:continue
                s['proposed50']+=1
                i=np.asarray([u['i'] for u in hits if u['small']],int)
                if not len(i):continue
                assert (r['source'][i]==dev.index('stress-dev')).all()
                s['proposed25']+=1
                i=i[clear[i]]
                if not len(i):continue
                s['room']+=1
                # Require the proposal to have a free same-class label
                # at both windows. The screen does not use this flag at
                # inference, so it only describes potential recoveries.
                i=i[good[i]]
                if not len(i):continue
                s['covered']+=1
                i=i[gate[i]]
                if not len(i):continue
                s['gate']+=1
                f=values[i].max()
                rivals=int(len(confusers)-np.searchsorted(confusers,f))
                ranks.append(rivals)
                s['score']+=int(f>op['threshold'])
                s['eligible_no_risk']+=int(rivals==0)
                if group=='all':
                    cases.append(dict(head=name,index=j,proposals=len(i),score=round(f,6),
                         margin=round(f-op['threshold'],6),unsafe_at_or_above=rivals))
            s.update(min_unsafe=min(ranks) if ranks else '',median_unsafe=int(np.median(ranks)) if ranks else '',
                     unsafe_10_or_less=sum(x<=10 for x in ranks),unsafe_100_or_less=sum(x<=100 for x in ranks),
                     threshold=op['threshold'],max_unsafe=round(float(confusers.max()),6))
            summaries.append(s)
            if group=='all':
                print(name,*[s[k] for k in ('missing50','proposed50','proposed25','room','covered','gate','score',
                                           'min_unsafe','median_unsafe','unsafe_10_or_less')],flush=True)
    export_csv(dest,summaries)
    export_csv(dest.with_name(dest.stem+'-rank.csv'),cases)
if __name__=='__main__':trace(Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3:])
