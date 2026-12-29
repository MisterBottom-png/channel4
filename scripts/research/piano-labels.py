"""Generate a metrical reference from MusicNet's musician-checked attack
alignments, before opening any Sundrift predictions. Only timing and meter
metadata are used. Metrical positions between attacks are interpolated.
The resulting beat times are *derived*, not individual human beat taps.
The input directory must contain MusicNet Inspector's metadata.csv and
reference/{id}.csv. See RESEARCH.md for edition and transfer identifiers."""
import csv, json, statistics, sys, math, hashlib, bisect, collections
from pathlib import Path
src,dest=Path(sys.argv[1]),Path(sys.argv[2])
def sha(f): return hashlib.sha256(f.read_bytes()).hexdigest()
assert sha(src/'metadata.csv')=='1308d938bafb594e3b0471f2bdda3630da352f881857f265f92114cf398de7ca'
# (Prelude, Fugue), BWV 846 through 868. Printed time signature metadata
# in the CC0 Open WTC Book I edition, PDF SHA256 22f5148d3591147c97227832165b21933134b4d8f96a96e276513b8001a99e5d.
# BWV 860 prelude has two simultaneous signatures. Neither is used as a
# unique ground truth. Keep the piece for all playability measurements.
ref={
846:('4/4','4/4'),847:('4/4','4/4'),848:('3/8','4/4'),849:('6/4','2/2'),
850:('4/4','4/4'),851:('4/4','3/4'),852:('4/4','4/4'),853:('3/2','4/4'),
854:('12/8','4/4'),855:('4/4','3/4'),856:('12/8','3/8'),857:('4/4','4/4'),
858:('12/16','4/4'),859:('4/4','6/4'),860:(None,'6/8'),861:('4/4','4/4'),
862:('3/4','4/4'),863:('6/8','4/4'),864:('4/4','9/8'),865:('9/8','4/4'),
866:('4/4','3/4'),867:('4/4','2/2'),868:('4/4','4/4')}
units={'Whole':4,'Half':2,'Quarter':1,'Eighth':.5,'Sixteenth':.25,'Thirty Second':.125,'Sixty Fourth':.0625}
def build(entry):
    name=entry['id']
    bwv=int(entry['catalog_name'][3:])
    part=int(entry['movement'][0])-1
    signature=ref[bwv][part]
    scores=src/'reference'/(name+'.csv')
    labels=list(csv.DictReader(scores.open()))
    row=dict(id=name,key=str(bwv)+('F' if part else 'P'),duration=int(entry['seconds']),
        annotationHash=sha(scores),meter=signature,annotations=len(labels))
    if not signature:return row
    ratios=[]
    # Despite the column name, end_beat in this release is a duration in
    # score units. Beat units differ between files. Estimate the power-of-two
    # scale via duration tags only. Never infer it from recorded tempo.
    for x in labels:
        kind=x['note_value']
        if kind in units:
            v=float(x['end_beat'])
            if v>0:ratios.append(v/units[kind])
    scale=2**round(math.log2(statistics.median(ratios)))
    assert .5<=scale<=4
    aligned=collections.defaultdict(list)
    for x in labels:
        aligned[float(x['start_beat'])/scale].append(int(x['start_time'])/44100)
    pos=sorted(aligned)
    ts=[statistics.median(aligned[p]) for p in pos]
    assert all(t<=s for t,s in zip(ts,ts[1:])),name
    n,d=map(int,signature.split('/'))
    # A dotted beat in compound time. Simple time uses the written
    # denominator. Report bar starts separately (tactus ambiguity).
    pulses=n//3 if n>=6 and n%3==0 else n
    step=4*n/d/pulses
    beats=[];direct=[];bars=[];wide=[];directBars=[]
    for i in range(math.ceil(pos[0]/step),math.floor(pos[-1]/step)+1):
        p=i*step
        j=bisect.bisect_left(pos,p)
        if pos[j]==p:
            t=ts[j]
            direct.append(t)
            if i%pulses==0:directBars.append(t)
        else:
            assert j>0
            k=(p-pos[j-1])/(pos[j]-pos[j-1])
            t=ts[j-1]+k*(ts[j]-ts[j-1])
            if pos[j]-pos[j-1]>2*step:wide.append(t)
        beats.append(t)
        if i%pulses==0:bars.append(t)
    return dict(**row,start=ts[0],end=ts[-1],scale=scale,pulses=pulses,
        beats=beats,bars=bars,direct=direct,directBars=directBars,wide=wide)
items=[r for r in csv.DictReader(open(src/'metadata.csv')) if r['source']=='Kimiko Ishizaka']
assert len(items)==39 and all(r['composer']=='Bach' and r['composition'].startswith('WTK I,') for r in items)
tracks={item['id']:build(item) for item in items}
print({i:sum(len(v.get(i,[])) for v in tracks.values()) for i in ['beats','bars','direct','directBars','wide']})
print('Unambiguous meters',collections.Counter(v['meter'] for v in tracks.values()))
dest.write_text(json.dumps(tracks,separators=(',',':'))+'\n')
print(sha(dest))
