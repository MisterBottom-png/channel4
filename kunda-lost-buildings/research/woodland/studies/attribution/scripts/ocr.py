"""NARA, RG 242. Забирает общедоступный OCR по 100 кадров. Каждую ссылку связывает с исходным кадром по objectId.
Список для воспроизведения после отбора находится в tables/rolls.csv. Оцифровка и OCR меняются."""
from oj import *
import sys,re,requests,gzip,time,math,urllib.parse
from datetime import datetime,timezone
rolls=W/'rolls'
rolls.mkdir(parents=True,exist_ok=True)
URL='https://catalog.archives.gov/proxy/'
def js(url,**params):
    for attempt in range(3):
        try:
            a=requests.get(URL+url,params=params,headers={'Accept':'application/json'},timeout=42)
            if a.status_code in (429,403):
                raise SystemExit('Остановка при ограничении доступа '+str(a.status_code))
            a.raise_for_status()
            return a.json()
        except (ValueError,requests.RequestException) as e:
            if attempt==2:raise
            time.sleep(3*(attempt+1))
def roll(d):
    return d['digitalObjects'][0]['objectFilename'].rsplit('-',1)[0]
def query(term):
    return js('records/search',q='"'+term+'"',ancestorNaId=569,limit=100)['body']['hits']
def getrecord(na):
    return js('records/search',naId=na,limit=1)['body']['hits']['hits'][0]['_source']['record']
def retrieve(na,doc=None):
    sub=rolls/str(na)
    sub.mkdir(parents=True,exist_ok=True)
    file=sub/'meta.gz'
    if not file.exists():
        doc=doc or getrecord(na)
        assert int(doc['naId'])==int(na)
        needles={str(z['objectId']):[p,z['objectFilename'],z['objectUrl']] for p,z in enumerate(doc['digitalObjects'],1)}
        with gzip.open(file,'wt')as f:json.dump({'roll':roll(doc),'ids':needles,'collection':doc['ancestors'][-1]['title']},f)
    meta=readmeta(na)
    path=sub/'001.gz'
    pages=math.ceil(len(meta['ids'])/100)
    for n in range(1,pages+1):
        p=sub/('%03d.gz'%n)
        if p.is_file():continue
        r=js('extractedText/'+str(na),limit=100,page=n)
        assert str(r['naId'])==str(na) and int(r['page'])==n
        with gzip.open(p,'wt',encoding='utf8')as f:json.dump(r,f,ensure_ascii=False)
        if n*100>=int(r['total']):break
        time.sleep(.46) # бережная скорость для читального сервиса
    print(na,meta['roll'],len(meta['ids']),flush=True)
def readmeta(na):
    with gzip.open(rolls/str(na)/'meta.gz','rt')as f:return json.load(f)
def pages(na):
    meta=readmeta(na)
    ref=meta['ids']
    seen=set()
    for path in sorted((rolls/str(na)).glob('[0-9]*.gz')):
        with gzip.open(path,'rt')as f:j=json.load(f)
        for z in j['digitalObjects']:
            oid=str(z['objectId'])
            if oid not in ref or oid in seen:continue
            seen.add(oid)
            pg,fn,u=ref[oid]
            yield meta['roll'],str(na),pg,fn,u,z.get('extractedText')or ''
def iiif(u,w=1650):
    return 'https://catalog.archives.gov/iiif/3/'+urllib.parse.quote(u.split('/media')[-1],safe='')+f'/full/!{w},{w}/0/default.jpg'
local=r'\b(?:[Oo0]j[aä][\s-]*k[üiuüaäo]l[l]?[aäe]?|[Oo0]i[äa][\s-]*k[üu]la|[Tt][o0][o0]ls[eäa]|[Tt]ol[sß]bur[gd]|[Tt][o0]lse[\s-]*[Bb]a[ch]+)\b'
town=r'\b(?:[Kk][uü][nm]d[aä]|[Kk]u[nm]da[sh])(?:[\s-]*(?:Hafen|Bucht|Mühle|[Ff]lu[ßs]+|[Ss]tadt))?\b'
bld=r'(?i)stellung[s\s-]*bau|ausbau|unterst[äa]nd|unter[kc]u[nm]ft|lager|unterstell|bunker|unterstand|deckun[gq]|[pP]i[.\s-]*[Ss]t|munition|[fF]lak|[zZ]ement|[Ww]ald[lL]ager|[Ss]t[üu]tz[pP]'
def check(only=None):
    found=[];log=[]
    for d in sorted(rolls.glob('[0-9]*')):
        if not (d/'meta.gz').exists():continue
        if only and d.name not in only:continue
        meta=readmeta(d.name)
        count=non=lo=ku=both=pdf=0
        for r,na,p,fn,u,s in pages(d.name):
            if fn.lower().endswith(".pdf"):
                pdf+=1
                continue
            count+=1
            if s.strip():non+=1
            a=re.search(local,s,re.I);b=re.search(town,s,re.I)
            if a or b:
                lo+=int(bool(a));ku+=int(bool(b))
                both+=int(bool(a and b))
                idx=(a or b).start()
                found.append([r,na,p,fn,int(bool(a)),int(bool(b)),int(bool(re.search(bld,s))),' '.join(s[max(0,idx-81):idx+113].split()),u])
        log.append([meta['roll'],d.name,len(meta['ids']),pdf,count,non,lo,ku,both])
    out(W/'ocr-matches.csv',found,'roll naId page filename local town theme context url')
    out('rolls.csv',sorted(log),'плёнка naId всего_файлов исключено_PDF OCR_записей с_текстом местный_маркер город оба')
    print(len(log),len(found))
if __name__=='__main__':
    if len(sys.argv)>1 and sys.argv[1]=='download':
        for d in dt('rolls'):retrieve(d['naId'])
    check()
