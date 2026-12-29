"""Freeze disjoint sets by acoustic feature digest and normalized artist credit."""
import csv,hashlib,json,re,sys,unicodedata
from pathlib import Path
src=Path(sys.argv[1])
output=Path(sys.argv[2])
output.mkdir(exist_ok=True,parents=True)
samples=json.loads((src/'compact/index.json').read_text())
def sha(text):return hashlib.sha256(text.encode()).hexdigest()
def normal(name):
    t=unicodedata.normalize("NFKD",name).encode('ascii','ignore').decode().casefold()
    return re.sub(r'[^a-z0-9]','',re.sub(r'^the\s+','',t))
artist={int(x['id']):normal(x['artist']) for x in csv.DictReader((src/'billboard-2.0-index.csv').open()) if x['title']}
parent={}
def find(v):
    parent.setdefault(v,v)
    if parent[v]!=v:parent[v]=find(parent[v])
    return parent[v]
for x in samples:
    a=artist[int(x['id'])]
    assert a
    one,two=sorted([find('0'+a),find('1'+x['hash'])])
    parent[two]=one
groups={}
seen=set()
parts={'train':[],'dev':[],'test':[]}
for x in samples:
    key=x['hash']
    if key in seen:continue
    seen.add(key)
    g=sha('sd-bars-v1:'+find('1'+key))
    u=int(g[:8],16)/2**32
    part='train' if u<.65 else 'dev' if u<.8 else 'test'
    groups[g]=part
    parts[part].append(dict(id=x['id'],hash=key,group=g,starts=x['starts']))
assert len(seen)==740
for a in parts:
    for b in parts:
        if a==b:continue
        for feature in ['group','hash']:
            assert not ({v[feature] for v in parts[a]} & {v[feature] for v in parts[b]})
for k,rows in parts.items():
    text=json.dumps(rows,separators=(',',':'),sort_keys=True)
    (output/(k+'.json')).write_text(text)
    print(k,len(rows),len({x['group'] for x in rows}),sha(text))
