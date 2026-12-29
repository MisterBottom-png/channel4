"""Summarize continuity at the annotated clock, independent of F-measure.
One row per performance, at the same clock support as the primary scores.
No audio or music notation is collected or written in this experiment."""
from pathlib import Path
import hashlib, json, statistics, sys
import mir_eval
import numpy as np
assert mir_eval.__version__=='0.8.2'
W,R,out = map(Path,sys.argv[1:4])
def read(f): return json.loads(Path(f).read_text())
def checked(name,want):
    f=W/(name+'.json')
    assert hashlib.sha256(f.read_bytes()).hexdigest()==want
    return read(f)
keys=checked('piano-truth','2a1a57a00c0f0a06b5d13418e0c4252e32077974e2413cec92e4b27d5858c002')
quartet=checked('quartet-labels','8c779d91bfd026991f7bc334b497b48e27b80d67582e289f4f1ccabf039d820e')
schubert=checked('schubert-labels','42c27b1f9d05f6610b32a1825d01e843a17d3323086fdd9f0a048d21fdaff25d')
main=read('reports/game.json')
past=read('reports/previous.json')
def archive(k,duration):
    if k=='st_louis_blues':
        p,=(R/'human/jaah/annotations/beats').glob('*'+k+'.beats')
        annotations=[float(line.split()[0]) for line in p.read_text().splitlines() if line.strip()]
    else:
        assert k=='livery_stable_blues'
        a=read(R/'jaah/annotations'/(k+'.json'))
        annotations=[b for part in a['parts'] for b in part['beats']]
    t=read(R/'pd'/(k+'.timing.json'))
    shift=read('reports/frame-centre.json')['offsetSeconds']
    beat=[t['offset']+t['rate']*(x-shift) for x in annotations]
    return dict(beats=[x for x in beat if 0<=x<duration],pulseEnd=duration)
names=('CMLc','CMLt','AMLc','AMLt')
def metrics(ref,ts):
    y=np.asarray(ref['beats'],dtype='float64')
    z=np.asarray(ts,dtype='float64')
    if 'pulseEnd' in ref:z=z[(z>=0)&(z<ref['pulseEnd'])]
    else:z=z[(z>=ref['start']-.0700001)&(z<=ref['end']+.0700001)]
    assert len(y)>2 and len(z)>2 and np.all(np.diff(y)>=0) and np.all(np.diff(z)>0)
    vals=mir_eval.beat.continuity(y,z)
    return dict(zip(names,map(float,vals)))|dict(f1=mir_eval.beat.f_measure(y,z),detected=len(z),reference=len(y))
result={'protocol':'Exploratory. mir_eval 0.8.2 continuity with both relative tolerances 17.5%. Macro means, same windows as F1, no first-five-second trimming. AML allows alternate levels and phase. Includes the fallback grid.','groups':{}}
def batch(category,n,previous,current,labels=None,models=None):
    if previous:
        older=read(W/(previous+'.json'))['data']
        newer=read(W/(current+'.json'))['data']
    else:
        older=past['data']
        newer=main['data']
    for src,control in ((older,past['data']),(newer,main['data'])):
        assert src['pipeline']==control['pipeline']
        assert src['browser']==control['browser']
        assert not src.get('ablation') and not src.get('quick')
    assert older['tracks'].keys()==newer['tracks'].keys()
    rows={}
    for k,item in newer['tracks'].items():
        if labels is not None and k not in labels:continue
        ref=labels[k] if labels is not None else archive(k,item['duration'])
        old=older['tracks'][k]
        assert item['audioSha256']==old['audioSha256']
        if 'audio' in ref:assert ref['audio']==item['audioSha256']
        src={'previous':old,'game':item}
        if models is not None:
            for ckpt in ['small0','final0']:
                src[ckpt]=read(R/models/'predictions'/(k+'-'+ckpt+'.json'))
        rows[k]={mode:metrics(ref,x['beats']) for mode,x in src.items()}
    assert len(rows)==n
    summary={}
    for mode in next(iter(rows.values())):
        cells=[v[mode] for v in rows.values()]
        agg={key:statistics.fmean(d[key] for d in cells) for key in (*names,'f1')}
        agg['anyGain']=agg['AMLt']-agg['CMLt']
        agg['broken']=agg['CMLt']-agg['CMLc']
        agg['halfOrOffbeat']=sum(d['AMLt']-d['CMLt']>=.25 for d in cells)
        summary[mode]=agg
        print(category,mode,n,*(f'{agg[k]:.3f}' for k in ('f1',*names)),agg['halfOrOffbeat'],flush=True)
    result['groups'][category]={'n':n,'summary':summary,'detail':rows}
for g,n in [('reference',6),('holdout',5)]:
    batch(g,n,None,None,{x['key']:x['ref'] for x in main['labelled'] if x['group']==g},'')
batch('jazz',1,'livery-before-v4','archival-latest',models='pd')
batch('blues',1,'stlouis-previous','stlouis-latest',models='stlouis')
batch('piano',38,'piano-previous','piano-final',{k:v for k,v in keys.items() if v['meter']},'net')
batch('quartet',16,'quartet-previous','quartet-final',quartet)
batch('schubert',20,'schubert-previous','schubert-game',schubert)
out.write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
