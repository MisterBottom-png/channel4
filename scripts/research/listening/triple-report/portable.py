"""Build the portable results reader from the public, anonymous tables only.
No private evaluation setup, audio, inference framework or network is needed.
"""
from pathlib import Path
import base64
import csv
import gzip
import hashlib
import json
import re
import sys

home = Path(__file__).resolve().parent
src, target = map(Path, sys.argv[1:3])
complete = '--draft' not in sys.argv
folder = src / 'scores'


def dumps(v):
    return json.dumps(v, ensure_ascii=False, separators=(',', ':'), allow_nan=False)


def read(name):
    with (folder / (name + '.csv')).open(encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


def archived(name):
    return json.loads(gzip.decompress((folder / (name + '.json.gz')).read_bytes()))


def columns(doc):
    txt = (src / doc).read_text()
    return [[row.strip().strip('|').split(' | ') for row in block.splitlines() if row.startswith('| ') and not row.startswith('| ---')]
            for block in txt.split('\n\n') if block.startswith('| ')]


def code(x):
    return base64.b64encode(gzip.compress(dumps(x).encode(), 9, mtime=0)).decode('ascii')


def digest(b):
    return hashlib.sha256(b).hexdigest()


table_data = {}
for path in sorted(folder.glob('*.csv')):
    with path.open(encoding='utf-8', newline='') as f:
        rows = list(csv.reader(f))
    assert rows and len(set(rows[0])) == len(rows[0])
    assert all(len(row) == len(rows[0]) for row in rows)
    # Embed a lossless string array per table. Only inflate the selected table.
    table_data[path.stem] = dict(n=len(rows) - 1, headings=rows[0], data=code(rows[1:]), sha=digest(path.read_bytes()))

dev = archived('development')
test = archived('transfer')
fresh = archived('fresh')
assert dev['current'] == test['model']
assert fresh['lock'] == test['lock']
assert fresh['forecast'] == test['scores']['kit-reserve']['forecast']
assert fresh['tests'] == test['scores']['kit-reserve']['hash']
if complete:
    assert len(test['scores']) == 11
    for name in ['veto', 'browser']:
        assert archived(name)['lock'] == test['lock']
    assert {'veto-per-recording', 'browser-trials', 'targets', 'transfer-clips'} <= table_data.keys()

families = ['All', 'Kick', 'Snare', 'Cymbal']
panel = {}
for w, models in dev['metrics']:
    for i, arms in enumerate(models):
        for j, v in enumerate(arms):
            key = 'development'
            record = [5032, v['ref'], v['calls'], v['hits'], v['empty'], v['seconds']]
            panel.setdefault(key, {}).setdefault(str(w), {}).setdefault(families[j], []).append(record)

for kind in ['panels', 'transfer-panels']:
    for r in read(kind):
        if kind == 'panels':
            p, w = r['panel'], r['window_ms']
            family = r['class'].replace('Pooled', 'All')
            i = ['Frozen', 'Experiment'].index(r['model'])
            args = ['clips', 'truth', 'calls', 'found', 'drumless_false', 'seconds']
        else:
            if r['variant'] == 'Float correction':
                continue
            p, w = r['panel'], r['tolerance_ms']
            family = r['drum']
            i = ['Frozen', 'Export'].index(r['variant'])
            args = ['clips', 'ref', 'detected', 'tp', 'drumless_fp', 'duration_s']
        data = panel.setdefault(p, {}).setdefault(w, {}).setdefault(family, [None, None])
        assert data[i] is None
        values = [int(r[k]) for k in args[:-1]] + [float(r[args[-1]])]
        assert values[3] <= min(values[1], values[2])
        assert values[2] - values[3] == int(r['false' if kind == 'panels' else 'fp'])
        data[i] = values
for key, data in panel.items():
    for w in ['25', '50']:
        for i in [0, 1]:
            for j in [1, 2, 3, 4]:
                assert data[w]['All'][i][j] == sum(data[w][k][i][j] for k in families[1:]), key
assert len(panel) == 13 + len(test['scores'])
groups = {s: {k: v for k, v in values.items()} for s, values in fresh['stats'].items()}
quiet = {w: [] for w in ['25', '50']}
for r in read('dev-quiet'):
    quiet[r['window_ms']].append([r[k] for k in ['clip_1based', 'snare_1based', 'candidate_count', 'frozen_stage', 'int8_stage', 'int8_top_score']])
assert len(quiet['50']) == len(quiet['25']) == 684
for idx, w in enumerate(['50', '25']):
    groups[w]['development'] = dev['intervals'][idx]
total = sum(v['n'] for v in table_data.values())
music = columns('scores/MUSIC.md')
assert len(music) == 4
def optional(key):
    return read(key) if key in table_data else []

extra = dict(status='Final' if complete else 'Partial',total=total,panels=panel,overlaps=groups,quiet=quiet,
             veto=optional('veto-per-recording'),cost=optional('browser-summary'),targets=optional('targets'),
             music=music,dev=columns('SCORES.md')[1],agreement=read('transfer-deltas'),
             lock=test['lock'], digest=test['model'], data=table_data)
html = (home / 'reader.html').read_text(encoding='utf-8')
assert html.count('__PUBLIC_SCORES__') == 1
body = html.replace('__PUBLIC_SCORES__',dumps(extra).replace('<',r'\u003c').replace('>',r'\u003e').replace('&',r'\u0026'))
assert not re.search(r'(?i)https?://|<iframe|<script +src|<link +rel|@import|<audio|<video|file://|\.mp3\b',body)
target.write_text(body,encoding='utf-8')
print(target.name,len(table_data),total,len(body.encode()),digest(body.encode()))
