"""Audit errors against individual sites without treating repeated
renders of one background as independent observations. This table
supplements the paired whole-background uncertainty estimates."""
from pathlib import Path
import csv,sys
from collections import Counter,defaultdict
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from report import load,write,NAMES

metrics=('gain','lost','moved','introduced','removed')
def stages(root,dest,stem,label,step,n=192):
    common=('ms','variant','family','metric')
    rows=defaultdict(Counter)
    methods=registry=None
    observed=defaultdict(Counter)
    for i in range(0,n,step):
        v=load(root/(stem+'-'+str(i)+'-'+str(i+step)+'.json.gz'))
        assert (v['begin'],v['end'])==(i,i+step)
        if methods is None:
            methods=v['methods']
            registry=v.get('registry')
        else:
            assert methods==v['methods'] and registry==v.get('registry')
        for s in v['summary']:
            key=tuple(s[k] for k in common)
            rows[key].update({k:n for k,n in s.items() if k not in common})
        for r in v['records']:
            assert i<=r['id']<i+step
            fields=(r['w'],r['name'],NAMES[r['k']+1],r['metric'],r['kit'],r['condition'],r['id'],r['tick'],r['central'])
            t=observed[fields]
            t['events']+=1
            t['renders']|=1<<r['mask']
            for bit,name in [(0,'kick'),(1,'snare'),(2,'cymbal'),(5,'bass')]:
                t['near_'+name]+=int((r['nearby']>>bit)&1)
                t['previous_'+name]+=int((r['previous']>>bit)&1)
    summary=[]
    points=[]
    for key,t in sorted(observed.items()):
        assert t['events']==t['renders'].bit_count()<=8
        points.append({**dict(zip(common+('kit','condition','background','tick','central'),key)),**t})
    projected=Counter()
    for r in points:projected[tuple(r[k] for k in common)]+=r['events']
    with (dest/(label+'.csv')).open() as f:
        data={(int(r['ms']),r['variant'],r['family']):r for r in csv.DictReader(f)}
    assert len(rows)==len(methods[1:])*2*4*len(metrics)
    for key,t in sorted(rows.items()):
        a=key[:-1]
        assert int(data[a][key[-1]])==t['events']
        if key[2]!='All':assert projected[key]==t['events']
        summary.append({**dict(zip(common,key)),**t})
    write(dest/(label+'-locations.csv'),summary)
    # Store aggregate positions for generated material only. On music
    # never store or export an event trace or the original file name.
    if points:
        import io,gzip
        mem=io.StringIO()
        out=csv.DictWriter(mem,fieldnames=list(points[0]),lineterminator='\n')
        out.writeheader();out.writerows(points)
        (dest/(label+'-positions.csv.gz')).write_bytes(gzip.compress(mem.getvalue().encode(),mtime=0))
    print(len(methods)-1,'alternatives',len(summary),'rows',len(points),'affected synthetic positions')
    for key,t in rows.items():
        w,name,k,m=key
        if w==50 and k=='All' and m=='introduced' and t['events'] and not name.endswith('-add'):
            print(name,t['events'],t['distinct_ticks'],t['backgrounds'],t['near_bass'])
if __name__=='__main__':
    stages(Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3],sys.argv[4],int(sys.argv[5]))
