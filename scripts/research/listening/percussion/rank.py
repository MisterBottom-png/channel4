"""Dev-only shortlist. No test manifests, products, scores or trials."""
from pathlib import Path
import sys
from study import read,sha,store

def rank(root,paths):
    records=[]
    seen=set()
    for prefix in paths:
        evalfile=root/(prefix+'.json')
        table=read(evalfile)
        assert table['code']==sha(Path(__file__).with_name('decision.py').read_bytes())
        for name,model in table['models'].items():
            if 'source' not in model:continue
            base,precision=name.rsplit('-',1)
            assert name not in seen
            seen.add(name)
            weights=root/(base+'-trainmodel.json')
            assert sha(weights.read_bytes())==model['source']
            config=read(weights)['config']
            for branch,s in model['scores'].items():
                a,b,c,d=s['sets'].values()
                eligible=s['passDev'] and config['width']<=28 and precision in ['i8','f16']
                records.append({'key':[prefix,name,branch],'canChoose':eligible,'size':model['size'],
                    'value':s['score'],'passed':s['passDev'],'cost':s['objective'],
                    'first':a['macro'],'second':b['macro'],'noise':c['negativeRate'],
                    'transfer':d['micro'],'silent':d['negativeRate'],
                    'transferP':sum(x[2] for x in d['counts'])/max(1,sum(x[1] for x in d['counts'])),
                    'transferR':sum(x[2] for x in d['counts'])/sum(x[0] for x in d['counts'])})
    choices=[r for r in records if r['canChoose']]
    high=max(t['value'] for t in choices)
    pool=[t for t in choices if t['value']>=high-.002]
    chosen=min(pool,key=lambda t:(t['size'],-t['cost'],t['key']))
    return {'top':high,'pick':chosen,'records':records}

if __name__=='__main__':
    root=Path(sys.argv[1])
    out=sys.argv[2]
    result=rank(root,sys.argv[3:])
    print('Choice',result['pick'])
    for row in sorted([t for t in result['records'] if t['canChoose']],key=lambda t:-t['value'])[:12]:
        print(*row['key'],row['size'],*[round(row[k]*100,2) for k in ('first','second','transfer','value')],
             round(row['noise'],3),round(row['silent'],3))
    if out!='-':store(root/(out+'.json'),result)
