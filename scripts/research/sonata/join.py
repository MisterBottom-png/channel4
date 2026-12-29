"""Crosswalk form markers from score units to independently timed note attacks.
The input is annotations only. No model predictions or game code."""
from pathlib import Path
import csv, json, statistics, sys, hashlib, collections, bisect, math
root,truth,dest=map(Path,sys.argv[1:4])
catalog=Path(__file__).with_name('catalog.json')
sha=lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(truth)=='8c779d91bfd026991f7bc334b497b48e27b80d67582e289f4f1ccabf039d820e'
info=json.loads(truth.read_bytes())
studies={}
for name,source in json.loads(catalog.read_bytes()).items():
    if not source['sha256']: continue
    idx=source['musicnet']
    ref=info[idx]
    assert ref['scale']==1 and ref['work'].lower()+'.'+str(ref['movement'])==name
    fn=root/'catalogs/sonata'/Path(source['url']).name
    assert sha(fn)==source['sha256'],name
    annotations=json.loads(fn.read_bytes())['labels']
    notes=root/'quartet/reference'/(idx+'.csv')
    assert sha(notes)==ref['annotation']
    groups=collections.defaultdict(list)
    instr=set()
    for r in csv.DictReader(notes.open()):
        pos=float(r['start_beat'])
        groups[pos].append(int(r['start_time'])/44100)
        instr.add((pos,r['instrument']))
    xs=sorted(groups)
    ys=[statistics.median(groups[p]) for p in xs]
    assert all(t<=s for t,s in zip(ys,ys[1:]))
    def similarity(p,q,duration=24,match_instruments=False):
        def mask(start):
            return {(round((x-start)*12),part if match_instruments else None)
                    for x,part in instr if start<=x<start+duration}
        u,v=mask(p),mask(q)
        return 2*len(u&v)/(len(u)+len(v))
    def event(x):
        j=bisect.bisect_left(xs,x)
        if j==len(xs):return None
        if xs[j]==x:return (ys[j],True)
        if j==0 or xs[j]-xs[j-1]>2:return None
        return (ys[j-1]+(ys[j]-ys[j-1])*(x-xs[j-1])/(xs[j]-xs[j-1]),False)
    def gap(x):
        j=xs.index(x)
        return x-xs[j-1]
    diagnostics={}
    if idx=='1788':
        strong=[67,595]
        assert [gap(x) for x in strong]==[2.5,2.5]
        assert similarity(*strong)==1
        diagnostics['returnGrid']=similarity(*strong)
        def unfold(x):return [x+int(x>=66)]
    elif idx=='1791':
        strong=[272,398]
        assert [gap(x)for x in strong]==[2.5,2.5]
        assert similarity(0,272)==1 and similarity(0,398)==1
        diagnostics['firstGrid']=similarity(0,272)
        diagnostics['returnGrid']=similarity(0,398)
        def unfold(x):return [x-1]
    else:
        assert idx=='1822'
        strong=[164,440]
        assert similarity(0,164)==1 and similarity(0,440)>.98
        diagnostics['firstGrid']=similarity(0,164)
        diagnostics['returnGrid']=similarity(0,440)
        diagnostics['longRepeat']=similarity(0,164,156,True)
        assert diagnostics['longRepeat']>.97
        def unfold(x):return [x,x+164] if x<160 else [x] if x<164 else [x+160]
    kinds={'major':set(),'zones':set(),'cadence':set()}
    for label in annotations:
        kind=label['type']
        if kind=='Structure' and label['line'] in ('top.1','top.2'):
            for pos in unfold(label['start']):
                if pos<=0:continue
                if label['line']=='top.1':kinds['major'].add(pos)
                kinds['zones'].add(pos)
        if kind=='Cadence':kinds['cadence'].update(unfold(label['start']))
    assert all(s in kinds['major'] for s in strong)
    kinds['supported']=set(strong)
    for k,bias in [('minus',-1),('plus',1)]:kinds[k]={v+bias for v in kinds['major']}
    targets={}
    for k,positions in kinds.items():
        anchors=[event(x)for x in sorted(positions)]
        values=[e[0]for e in anchors if e]
        assert all(t<=s for t,s in zip(values,values[1:]))
        detail=dict(times=values,omitted=anchors.count(None),
                    interpolated=sum(1 for e in anchors if e and not e[1]))
        if k in ('major','supported'):
            assert detail['omitted']==0 and detail['interpolated']==0
        targets[k]=detail
    studies[idx]=dict(source=source['sha256'],transfer=ref['audio'],mapping=diagnostics,targets=targets)
    print(name,idx,diagnostics,{k:(len(t['times']),t['omitted'],t['interpolated'])for k,t in targets.items()})
assert sum(len(v['targets']['major']['times']) for v in studies.values())==11
dest.write_text(json.dumps(studies,sort_keys=True,allow_nan=False,indent=2)+'\n')
print(sha(dest))
