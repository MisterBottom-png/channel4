"""Additional leakage audit. Never changes the registered partition.
No model access, no annotation time access. Only opaque recording indexes
and reasons leave the audit. Run the transfer audit only after forecasts
are sealed, because the jazz annotations and metadata share a file."""
import csv,hashlib,json,re,sys,unicodedata
from pathlib import Path
from difflib import SequenceMatcher
from collections import Counter

def sha(b):return hashlib.sha256(b).hexdigest()
def load(p):
    b=p.read_bytes()
    if sha(b)!=Path(str(p)+'.seal').read_text().strip():raise ValueError('Unsealed roster')
    return json.loads(b)
def key(s):
    k=unicodedata.normalize('NFKD',s.casefold()).encode('ascii','ignore').decode()
    k=re.sub(r'[^a-z0-9]+',' ',k.replace("'","").replace('&',' and ')).strip()
    return re.sub(r'^the ','',k)
def work(s):
    return {key(t)for t in [s,re.sub(r'\(.*?\)|\[.*?\]','',s),s.split(' (')[0]]if key(t)}
def people(s):
    return {key(x)for x in [s]+re.split(r'\s+(?:and|featuring|with|or|feat\.?|ft\.?|vs\.?|x|&)\s+|[,;/]',s,flags=re.I)if len(key(x))>1}
def close(a,b):
    if min(len(a),len(b))<7 or abs(len(a)-len(b))>max(len(a),len(b))*.19:return False
    if a[:1]!=b[:1] and a[-4:]!=b[-4:]:return False
    return SequenceMatcher(None,a,b).ratio()>=.91

def audit(root,base,dest,group,forecast):
    assert group in ('dev','test','jazz')
    roster={r['id']:r for r in csv.DictReader(open(root/'structure/billboard-2.0-index.csv',encoding='utf-8-sig'))}
    def meta(f):
        for i,r in enumerate(load(base/(f+'.json'))):
            row=roster[str(int(r['id']))]
            yield i,row['artist'],row['title'],r.get('hash')
    def transfer():
        sealed=load(forecast)
        assert sealed['group']=='jazz'
        for i,p in enumerate(sorted((root/'jaah/features').glob('*.csv.gz'))):
            raw=json.loads((root/'jaah/annotations'/(p.name[:-7]+'.json')).read_bytes())
            assert sealed['rows'][i]['id']=='J'+str(i+1)
            yield i,raw.get('artist',''),raw.get('title',''),sealed['rows'][i]['hash']
    artists=set();titles=set();records=set();counts=Counter()
    for f in (['train'] if group=='dev' else ['train','dev']):
        for _,artist,title,h in meta(f):
            artists.update(people(artist))
            titles.update(work(title))
            records.add(h)
    entries=[]
    for i,artist,title,h in (transfer() if group=='jazz' else meta(group)):
        reasons=[]
        if h in records:raise ValueError('Duplicated recording')
        a=people(artist);t=work(title)
        if not a:reasons.append('missingArtist')
        if not t:reasons.append('missingTitle')
        if artists & a:reasons.append('credit')
        elif any(close(s,y) for s in a for y in artists):reasons.append('alias')
        if titles & t:reasons.append('title')
        elif any(close(s,y) for s in t for y in titles):reasons.append('related')
        counts.update(reasons)
        entries.append(dict(index=i+1,reasons=reasons))
    kept=sum(not r['reasons']for r in entries)
    out=dict(code=sha(Path(__file__).read_bytes()),metadata=sha((root/'structure/billboard-2.0-index.csv').read_bytes()),
             split=group,counts=counts,n=len(entries),kept=kept,entries=entries)
    raw=(json.dumps(out,sort_keys=True,separators=(',',':'))+'\n').encode()
    with dest.open('xb') as f:f.write(raw)
    with Path(str(dest)+'.seal').open('x') as f:f.write(sha(raw)+'\n')
    print(group,len(entries),kept,counts)
if __name__=='__main__':
    root,base,dest,group,*pred=sys.argv[1:]
    audit(Path(root),Path(base),Path(dest),group,Path(pred[0]) if pred else None)
