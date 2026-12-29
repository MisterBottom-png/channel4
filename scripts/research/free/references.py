"""Construct score-quarter reference positions from MusicNet annotations.
Never reads an analysis, chart or gameplay timing. See PROTOCOL.md."""
import csv, json, statistics, sys, math, hashlib, bisect, collections
from pathlib import Path
src,dest=Path(sys.argv[1]),Path(sys.argv[2])
def digest(path): return hashlib.sha256(path.read_bytes()).hexdigest()
catalog=src/'net/metadata.csv'
assert digest(catalog)=='1308d938bafb594e3b0471f2bdda3630da352f881857f265f92114cf398de7ca'
units={'Whole':4,'Half':2,'Quarter':1,'Eighth':.5,'Sixteenth':.25,'Thirty Second':.125,'Sixty Fourth':.0625}
rows=[x for x in csv.DictReader(catalog.open()) if x['source']=='Museopen' and x['ensemble']=='Solo Piano']
assert len(rows)==20 and all(r['composer']=='Schubert' for r in rows)
def reference(r):
    key=r['id']
    annotations=src/'schubert/reference'/(key+'.csv')
    labels=list(csv.DictReader(annotations.open()))
    factors=[float(x['end_beat'])/units[x['note_value']] for x in labels if x['note_value'] in units and float(x['end_beat'])>0]
    scale=2**round(math.log2(statistics.median(factors)))
    times=collections.defaultdict(list)
    for x in labels:
        times[float(x['start_beat'])/scale].append(int(x['start_time'])/44100)
    pos=sorted(times)
    ts=[statistics.median(times[x]) for x in pos]
    assert all(t<=s for t,s in zip(ts,ts[1:])),key
    anchors=[]; beats=[]; wide=0
    for p in range(math.ceil(pos[0]),math.floor(pos[-1])+1):
        j=bisect.bisect_left(pos,p)
        if pos[j]==p:
            t=ts[j]
            anchors.append(t)
        else:
            assert j>0
            k=(p-pos[j-1])/(pos[j]-pos[j-1])
            t=ts[j-1]+k*(ts[j]-ts[j-1])
            if pos[j]-pos[j-1]>2:wide+=1
        beats.append(t)
    return dict(key=key,composer=r['composer'],work=r['catalog_name'],movement=int(r['movement'][0]),
        annotation=digest(annotations),audio=digest(src/'schubert/waves'/(key+'.wav')),
        start=ts[0],end=ts[-1],scale=scale,beats=beats,direct=anchors,wide=wide)
output={r['id']:reference(r) for r in rows}
dest.write_text(json.dumps(output,separators=(',',':'))+'\n')
print(digest(dest),len(output),sum(len(x['beats']) for x in output.values()),sum(len(x['direct']) for x in output.values()),sum(x['wide'] for x in output.values()))
