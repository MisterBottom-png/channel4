"""Paired results. All eight renders travel together in every sample."""
import csv
import gzip
from hashlib import sha256
import json
from pathlib import Path
import sys
import numpy as np

HERE = Path(__file__).parent
LOCK = 'a2439b7457f889f3fde0149b7ea465d98e758207f10ba5dbe2c2e8da74e551f4'
NAMES = ['All', 'Kick', 'Snare', 'Cymbal']
DRAWS = 5000
SEED = 783711

def check_code(hashes):
    for name, value in hashes.items():
        assert sha256((HERE / name).read_bytes()).hexdigest() == value, name

def load(path):
    b = path.read_bytes()
    assert sha256(b).hexdigest() == Path(str(path)+'.sha256').read_text().strip()
    doc = json.loads(gzip.decompress(b))
    assert doc['fingerprint'] == LOCK
    check_code(doc['code'])
    return doc

def write(path, data):
    assert data
    with path.open('w', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=data[0].keys(), lineterminator='\n')
        writer.writeheader()
        for row in data:
            assert row.keys() == data[0].keys()
            writer.writerow(row)

def pct(a,b,m=100):
    return round(float(m*a/b), 6) if b else ''

def stats(x,seconds):
    h = x['hits']
    return dict(miss=x['ref']-h, precision_pct=pct(h,h+x['fp']), recall_pct=pct(h,x['ref']),
                f1_pct=pct(2*h,h+x['fp']+x['ref']), fp_per_min=pct(x['fp'],seconds,60))

def values(rows):
    return {k:sum(r[k] for r in rows) for k in rows[0]}

def masks(records):
    yield 'all','all',range(len(records))
    for label in ('kit','condition','sync','quiet','carry'):
        field=[r['d'][label] for r in records]
        for name in sorted(set(field)):
            yield label,name,[i for i,t in enumerate(field) if t==name]
    for kit in sorted(set(r['d']['kit'] for r in records)):
        for quiet in [True,False]:
            label = 'quiet' if quiet else 'standard'
            yield 'kit_level',kit+'_'+label,[i for i,r in enumerate(records)
                                          if r['d']['kit']==kit and r['d']['quiet']==quiet]

def weights(design):
    rng = np.random.default_rng(SEED)
    kit = np.asarray([d['kit'] for d in design])
    m = np.zeros((DRAWS+1,len(kit)))
    m[0,:]=1
    for v in np.unique(kit):
        use=kit==v
        size=use.sum()
        m[1:,use]=rng.multinomial(size,[1/size]*size,size=DRAWS)
    assert np.all(m.sum(axis=1)==len(design))
    return m

def interval(out,ident,base,alt):
    for key in base:
        diff=alt[key]-base[key]
        lower,upper=np.nanpercentile(diff[1:], [2.5,97.5])
        out.append({**ident,'metric':key, 'T6_pct':round(base[key][0],6), 'variant_pct':round(alt[key][0],6),
            'delta_pp':round(diff[0],6),'p2_5':round(lower,6),'p97_5':round(upper,6),
            'n':int(np.sum(np.isfinite(diff[1:])))})

def summarize(source,output,files,label,fold,n):
    series=[load(path) for path in files]
    methods=series[0]['methods']
    assert methods[0]=='T6' and len(set(methods))==len(methods)
    bench=[]
    for trial in series:
        assert trial['code']==series[0]['code'] and trial['methods']==methods and trial['fold']==fold
        assert len(trial['rows'])==2*(trial['end']-trial['begin'])
        bench.append(dict(begin=trial['begin'],end=trial['end'],cpu_ms=trial['cpu'],wall_ms=trial['ms'],
                      peak_KiB=trial['peak'],**{k+'_ms':v for k,v in trial['cost'].items()}))
    lines,subgroups,delta,groups=[],[],[],[]
    for w in [50,25]:
        records=sorted([row for doc in series for row in doc['rows'] if row['w']==w],key=lambda r:r['d']['id'])
        design=[r['d'] for r in records]
        assert [d['id'] for d in design]==list(range(n))
        assert all(d['fold']==fold for d in design)
        assert all(r['seconds']>0 and set(r['out'])==set(methods) for r in records)
        boot=weights(design)
        baseline={}
        for name in methods:
            common=dict(ms=w,variant=name)
            a=[r['out'][name] for r in records]
            for label_type,val,idx in masks(records):
                if not idx:
                    continue
                total=values([a[i]['trio'] for i in idx])
                assert total['groups']==len(idx)
                assert total['same']+total['adjacent']+total['nearby']+total['loose']==total['complete']
                assert total['confirmed']<=total['complete']<=len(idx)
                seconds=sum(records[i]['seconds'] for i in idx)
                by_class=[values([a[i]['lines'][k] for i in idx]) for k in range(3)]
                for k,s in enumerate([values(by_class),*by_class]):
                    assert s['recovered']<=s['raw']<=s['targets'] and s['quietClean']<=s['quietN']
                    assert s['fp']==s['retained']+s['introduced']
                    r={**common,'family':NAMES[k],'axis':label_type,'subset':val,'recordings':8*len(idx),
                       'seconds':round(seconds,6),**s,**stats(s,seconds),'clean_pct':pct(s['recovered'],s['targets']),
                       'absent_pct':pct(s['falseResponse'],s['targets']),'quiet_clean_pct':pct(s['quietClean'],s['quietN']),
                       'raw_pct':pct(s['raw'],s['targets']),
                       **{t:x if k==0 else '' for t,x in total.items()}}
                    if label_type=='all':
                        lines.append(r)
                        if k==0 and w==50:
                            print(name, s['recovered'],s['falseResponse'],s['quietClean'],
                                  total['complete'],total['same'],total['confirmed'],s['gain'],s['lost'],
                                  s['introduced'],s['removed'],r['f1_pct'])
                    else:
                        subgroups.append(r)
            for k,klass in enumerate(NAMES):
                u=[values(t['lines']) if k==0 else t['lines'][k-1] for t in a]
                for i,z in enumerate(u):
                    groups.append({**common,'family':klass,'id':i,'kit':design[i]['kit'],
                       'condition':design[i]['condition'],'quiet':design[i]['quiet'],'sync':design[i]['sync'],
                       'carry':design[i]['carry'],'seconds':round(records[i]['seconds'],9),
                       **z,**{q:v if k==0 else '' for q,v in a[i]['trio'].items()}})
                x={t:boot @ np.array([z[t] for z in u],dtype=float) for t in
                   ('ref','hits','fp','targets','raw','recovered','falseResponse','quietClean','quietN')}
                h=x['hits']
                with np.errstate(divide='ignore',invalid='ignore'):
                    measure={'precision':100*h/(h+x['fp']), 'recall':100*h/x['ref'],
                        'f1':200*h/(h+x['fp']+x['ref']), 'clean':100*x['recovered']/x['targets'],
                        'raw':100*x['raw']/x['targets'], 'absent':100*x['falseResponse']/x['targets']}
                    if k==2 and x['quietN'][0]:
                        measure['quiet_clean']=100*x['quietClean']/x['quietN']
                if k==0:
                    for m in ['complete','confirmed','same']:
                        measure[m]=100*(boot@np.asarray([t['trio'][m] for t in a]))/n
                if name=='T6':
                    baseline[k]=measure
                else:
                    interval(delta,{**common,'family':klass},baseline[k],measure)
    assert len(lines)==8*len(methods)
    for r in lines+subgroups:
        if r['family']=='All':
            assert r['targets']==12*r['groups']
    for suffix,data in [('',lines),('-subgroups',subgroups),('-paired',delta),('-cost',bench)]:
        write(output/(label+suffix+'.csv'),data)
    dest=output/(label+'-groups.csv.gz')
    import io
    mem=io.StringIO()
    w=csv.DictWriter(mem,fieldnames=list(groups[0]),lineterminator='\n')
    w.writeheader()
    w.writerows(groups)
    dest.write_bytes(gzip.compress(mem.getvalue().encode(),mtime=0,compresslevel=6))
    print('paired draws per timing window',DRAWS,'cluster size',8,'backgrounds',n)

if __name__=='__main__':
    source,dest=map(Path,sys.argv[1:3])
    plan=sys.argv[3]
    if plan=='pilot07':
        summarize(source,dest,[source/(plan+'.json.gz')],'training','train',24)
    else:
        stem,label,fold,n,size=sys.argv[3:8]
        paths=[source/f'{stem}-{i}-{i+int(size)}.json.gz' for i in range(0,int(n),int(size))]
        summarize(source,dest,paths,label,fold,int(n))
