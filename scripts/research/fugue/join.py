"""Join event positions to an already frozen MusicNet alignment.
Reads no predicted beats, structures, terrain, or board data."""
import bisect,csv,hashlib,json,math,statistics,sys
from pathlib import Path
src,net,refs,dest=map(Path,sys.argv[1:])
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert digest(refs)=='2a1a57a00c0f0a06b5d13418e0c4252e32077974e2413cec92e4b27d5858c002'
catalog=json.loads(Path(__file__).with_name('catalog.json').read_text())
data={}
for key,ref in json.loads(refs.read_text()).items():
    if not ref['key'].endswith('F'):continue
    filename=ref['key'][:-1]+'.dez'
    path=src/filename
    assert digest(path)==catalog[filename]['sha256']
    labels=json.loads(path.read_text())['labels']
    metadata=net/(key+'.csv')
    assert digest(metadata)==ref['annotationHash']
    attack={}
    for row in csv.DictReader(metadata.open()):
        q=float(row['start_beat'])/ref['scale']
        attack.setdefault(q,[]).append(int(row['start_time'])/44100)
    pos=sorted(attack)
    times=[statistics.median(attack[q]) for q in pos]
    def time(q):
        assert pos[0]<=q<=pos[-1]
        j=bisect.bisect_left(pos,q)
        if pos[j]==q:return times[j]
        w=(q-pos[j-1])/(pos[j]-pos[j-1])
        return times[j-1]+w*(times[j]-times[j-1])
    n,d=map(int,ref['meter'].split('/'))
    width=4*n/d
    first=math.ceil(pos[0]/width)*width
    end=math.floor(pos[-1]/width)*width
    count=round((end-first)/width)
    assert count>3
    result=dict(work=ref['key'],meter=ref['meter'],fullBars=count,
        first=time(first),end=time(end),annotationHash=digest(metadata),labelHash=digest(path))
    for name,tag in [('subject','S'),('cadence','Cadence')]:
        raw=[float(r['start']) for r in labels if r['type']==tag]
        q=sorted(set(raw))
        unique=len(q)
        if name=='subject':
            result['firstSubjectDifference']=q[0]-pos[0]
            q=q[1:]
        valid=[x for x in q if pos[0]<=x<=pos[-1]]
        whole=[x for x in valid if first<=x<end]
        def shifted(i):
            return sorted(time(first+(x-first+i*width)%(end-first)) for x in whole)
        result[name]=dict(marks=len(raw),unique=unique,direct=sum(x in attack for x in valid),
            excluded=len(q)-len(valid),events=[time(x) for x in valid],shifts=[shifted(i) for i in range(count)])
    data[key]=result
assert len(data)==len(catalog)==18
dest.write_text(json.dumps(data,separators=(',',':'))+'\n')
print(digest(dest),len(data),'pieces')
print('Inconsistent initial subject',[(k,v['firstSubjectDifference']) for k,v in data.items() if v['firstSubjectDifference']])
for name in ['cadence','subject']:
    print(name,{field:sum(v[name][field] for v in data.values()) for field in ['marks','unique','direct','excluded']},
          sum(len(v[name]['events']) for v in data.values()),sum(len(v[name]['shifts'][0]) for v in data.values()))

