"""Validate all public score tables and create a deterministic viewer + CSV archive.
Reads only the public directory. Never reads a private audio or training file.
"""
from pathlib import Path
import base64
import collections
import csv
import gzip
import hashlib
import io
import json
import re
import sys
import zipfile

src = Path(sys.argv[1])
folder = src / 'scores'
viewer = folder / 'Sundrift-Scores.html'
destination = src / 'Sundrift-Results.zip'
page = viewer.read_text(encoding='utf-8')
raw = re.search(r'<script id="numbers" type="application/json">(.+?)</script>',page,re.S)
assert raw
report = json.loads(raw.group(1))
assert report['status'] == 'Final'
assert len(report['panels']) == 24
assert set(report['data']) == {p.stem for p in folder.glob('*.csv')}
sha = lambda b: hashlib.sha256(b).hexdigest()


def read(name):
    with (folder / (name + '.csv')).open(encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


def verify_rate(record, k, num, den):
    if not den:
        assert record[k] in ('—', '', '0.00%'), (k, record[k])
    else:
        assert abs(float(record[k].rstrip('%')) - num*100/den) < .005001, (k, record[k], num, den)


def check_panel(kind, expected_clips, expected_notes):
    dev = kind == 'dev'
    score = read('panels' if dev else 'transfer-panels')
    errors = read('dev-changes' if dev else 'transfer-clips')
    window = 'window_ms' if dev else 'tolerance_ms'
    shots = 'clips'
    label = 'class' if dev else 'drum'
    variant = 'model' if dev else 'variant'
    trial = 'Experiment' if dev else 'Export'
    matched = 'found' if dev else 'tp'
    missing = 'missed' if dev else 'miss'
    called = 'calls' if dev else 'detected'
    reference = 'truth' if dev else 'ref'
    false = 'false' if dev else 'fp'
    empty = 'drumless_false' if dev else 'drumless_fp'
    active = 'active_false' if dev else 'active_fp'
    all_drum = 'Pooled' if dev else 'All'
    count = collections.defaultdict(collections.Counter)
    seen = set()
    for r in errors:
        key = (r['panel'],r[window])
        identity = (*key,r['clip_1based'])
        assert identity not in seen
        seen.add(identity)
        pairs = count[key]
        pairs['clips'] += 1
        for word in ('new','removed','retained','gained','lost'):
            assert int(r['all_'+word]) == sum(int(r[k+'_'+word]) for k in ('kick','snare','cymbal'))
            for k in ('all','kick','snare','cymbal'):
                entry = k+'_'+word
                pairs[entry] += int(r[entry])
    assert len(seen)==2*expected_clips
    lookup = {(r['panel'],r[window],r[label],r[variant]):r for r in score}
    assert len(lookup)==len(score)
    for (panel,w,drum,method), r in lookup.items():
        n,tp,p,fp = map(lambda t:int(r[t]),[reference,matched,called,false])
        assert n==tp+int(r[missing]) and p==tp+fp
        assert fp==int(r[empty])+int(r[active])
        # Development omits metrics on negative-only panels. The transfer ledger
        # gives 0% precision for false calls when no references were present.
        if dev and not n:
            assert r['precision_pct']==r['recall_pct']==r['f1_pct']=='—'
        else:
            verify_rate(r,'precision_pct',tp,p)
        verify_rate(r,'recall_pct',tp,n)
        if n:
            verify_rate(r,'f1_pct',2*tp,p+n)
        if method!=trial:
            continue
        base = lookup[panel,w,drum,'Frozen']
        family = 'all' if drum==all_drum else drum.lower()
        vals = count[panel,w]
        assert vals['clips']==int(r[shots])
        assert int(base[matched])+vals[family+'_gained']-vals[family+'_lost']==tp
        assert vals[family+'_new']+vals[family+'_retained']==fp
        assert vals[family+'_removed']+vals[family+'_retained']==int(base[false])
    for w in ('25','50'):
        selected = [r for r in score if r[window]==w and r[label]==all_drum and r[variant]==trial]
        assert sum(int(r[shots]) for r in selected)==expected_clips
        assert sum(int(r[reference]) for r in selected)==expected_notes


check_panel('dev',5032,21719)
check_panel('post',6684,36741)
assert len(read('veto-per-recording'))==75
assert len(read('dev-quiet'))==1368
assert len(read('browser-trials'))==96
assert len(read('cutoffs'))==27
assert len(read('targets'))==50
assert sum(r['status']=='Fail' for r in read('targets'))==8
assert len(read('fits'))==114
assert len(read('fresh-groups'))==768
assert len(read('structure'))==36
assert len(read('music'))==29

contents={viewer.name:viewer.read_bytes()}
total=0
for name,entry in report['data'].items():
    f=folder/(name+'.csv')
    body=f.read_bytes()
    assert entry['sha']==sha(body)
    lines=list(csv.reader(io.StringIO(body.decode('utf-8'),newline='')))
    assert entry['headings']==lines[0] and entry['n']==len(lines)-1
    assert lines[1:]==json.loads(gzip.decompress(base64.b64decode(entry['data'],validate=True)))
    assert not re.search(rb'(?i)file://|data:audio|\.mp3\b|\.(wav|flac|ogg)\b|(?<!\w)nan(?!\w)|undefined|infinity',body)
    contents['Tables/'+name+'.csv']=body
    total+=entry['n']
assert total==report['total']
audit = folder/'initial-results.xlsx'
with zipfile.ZipFile(audit) as z:
    assert not any('externalLink' in name or 'media/' in name for name in z.namelist())
contents['Earlier/Sundrift-Results.xlsx']=audit.read_bytes()
contents['Read me.txt']=f"""Sundrift · Listening research
Simultaneous drum detection

Start with Sundrift-Scores.html. The viewer runs offline. It contains all {total:,} rows from {len(report['data'])} tables. The same CSV files are in Tables. The Earlier folder holds a previous workbook. Use the HTML and CSV files for the current results.

The 8,568-byte detector remains in the playable preview. The 10,000-byte experiment recovered six more complete triples out of 384 on two unseen drum kits. Gains in the weakest class remain uncertain. False calls increased on the historical mixed tests. No game code or song is included here.

Results lets you select a panel, instrument and timing window. Triples compares the recordings with each hit removed in turn. Quiet hits traces the 684 quiet snare contacts. Checks lists the targets, negative recordings, browser costs and earlier music results. All data supports search, sorting and filtered CSV downloads in modern browsers.

Each trial is scored once per instrument using the full clip. FP means false calls and pp means percentage points. A dash indicates a metric that does not apply. Both timing windows refer to the same detections. Earlier and later versions of the same background are paired. Never add the repeated subgroup rows to obtain an overall score.

The CSV source digests and the viewer digest are listed in SHA256SUMS. The full study and the locked decision are available in the research branch.
https://github.com/MisterBottom-png/channel4/tree/sundrift-research
""".encode('utf-8')
contents['SHA256SUMS']=''.join(sha(b)+'  '+name+'\n' for name,b in sorted(contents.items())).encode('utf-8')
with zipfile.ZipFile(destination,'w') as archive:
    for name,b in sorted(contents.items()):
        member=zipfile.ZipInfo(name,date_time=(1980,1,1,0,0,0))
        member.external_attr=0o100644 << 16
        member.create_system=3
        archive.writestr(member,b,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
with zipfile.ZipFile(destination) as archive:
    assert not archive.testzip()
    assert archive.namelist()==sorted(contents)
    for name,b in contents.items():
        assert archive.read(name)==b
for f in [viewer,destination]:
    print(f.name,f.stat().st_size,sha(f.read_bytes()))
print('Verified',len(report['data']),'tables and',total,'rows')
