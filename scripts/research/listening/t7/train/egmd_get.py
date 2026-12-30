"""Pick E-GMD performances. Performance split from the publisher, kits split here."""
import csv,pickle,random,struct,zlib,os,sys,json,concurrent.futures as cf
sys.path.insert(0,os.path.dirname(__file__))
from rzip import R
U='https://storage.googleapis.com/magentadata/datasets/e-gmd/v1.0.0/e-gmd-v1.0.0.zip'
rows=list(csv.DictReader(open('data/egmd.csv')))
idx={a:(o,c,s,t) for a,o,c,s,t in pickle.load(open('data/egmd-index.pkl','rb'))}
kits=sorted({r['kit_name'] for r in rows});rng=random.Random(70707)
order=kits[:];rng.shuffle(order)
dev=order[:6];blind=order[6:12];train=order[12:]
json.dump({'train':train,'dev':dev,'blind':blind},open('data/egmd-kits.json','w'),indent=1)
want={'train':(train,'train',620),'dev':(dev,'validation',60),'blind':(blind,'test',60)}
pick=[]
for part,(ks,split,n) in want.items():
    by={}
    for r in rows:
        if r['split']==split and r['kit_name'] in ks and float(r['duration'])>=6: by.setdefault(r['id'],[]).append(r)
    ids=sorted(by);rng.shuffle(ids)
    # Every performance once, then a second and third kit for train.
    use={k:0 for k in ks};c=0
    while c<n:
        for q in ids:
            if c>=n:break
            r=min(by[q],key=lambda r:(use[r['kit_name']],rng.random()))
            by[q].remove(r)
            use[r['kit_name']]+=min(float(r['duration']),90);pick.append((part,r));c+=1
        ids=[q for q in ids if by[q]]
src=R(U)
def member(name):
    o,c,s,t=idx['e-gmd-v1.0.0/'+name]
    b=src.get(o,o+30+600+c)
    n,e=struct.unpack('<HH',b[26:30]);d=b[30+n+e:30+n+e+c]
    if len(d)<c:d+=src.get(o+30+n+e+len(d),o+30+n+e+c)
    return zlib.decompress(d,-15) if t==8 else d
def job(a):
    part,r=a;base=f"data/egmd/{part}/{r['midi_filename'].replace('/','_')[:-5]}"
    if os.path.exists(base+'.wav'):return 0
    open(base+'.mid','wb').write(member(r['midi_filename']))
    d=member(r['audio_filename']);open(base+'.wav','wb').write(d);json.dump(r,open(base+'.json','w'));return len(d)
for p in want:os.makedirs('data/egmd/'+p,exist_ok=True)
with cf.ThreadPoolExecutor(12) as ex:tot=sum(ex.map(job,pick))
print(len(pick),tot/1e9,'GB',{p:round(sum(float(r['duration']) for q,r in pick if q==p)/3600,2) for p in want})
