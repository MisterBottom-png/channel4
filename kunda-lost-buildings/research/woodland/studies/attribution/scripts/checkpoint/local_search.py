from oj import *
from lxml import html
import re
from urllib.parse import parse_qs,urlsplit
from collections import Counter
import csv
def allx():
    q={}
    for v in csv.reader(Path('logs/http.tsv').open(),delimiter='\t'):
        if len(v)!=6:continue
        s,ts,http,l,sha,url=v
        p=urlsplit(url)
        m=parse_qs(p.query)
        label={'ais.ra.ee':'AIS','dea.digar.ee':'DIGAR','kaardid.ra.ee':'KAARDID','galerii.kirmus.ee':'KOOBAS'}.get(p.netloc)
        if not label:continue
        if label=='AIS'and '/search' not in p.path:continue
        if label=='DIGAR' and not 'txq'in m:continue
        if label=='KAARDID' and not '/search'in p.path:continue
        if label=='KOOBAS' and not 'otsisona'in m:continue
        r=[k for k in ('q','title','refcode','otsisona','txq','place','maptitle','description') if k in m]
        if not r:continue
        path=Path(s)if '/'in s else Path('catalog')/s
        if s in q and q[s][2]=='200' and http!='200':continue
        q[s]=[label,ts,http,l,sha,url,path,' / '.join(m[k][0]for k in r)]
    return q
def shortp(t):
    x=t.xpath('//text()[not(ancestor::style) and not(ancestor::script)]')
    return ' '.join((' '.join(x)).split())
def counts(label,t):
    via=shortp(t)
    h=' '.join(t.xpath('//title/text()'))
    if label=='AIS':
        present=len(t.xpath('//table/tbody/tr[.//a[contains(@href,"unit/view?id")]]'))
        n=re.search('Näitan [0-9 -]+ tulemust ([0-9 ]+)st',via)
        if n:total=int(n[1].replace(' ',''))
        else:total=0 if 'Ei leitud ühtegi'in via else ''
    elif label=='KAARDID':
        present=len(t.xpath('//tr[td/a[contains(@href,"/map/view?id")]]'))
        total=0 if 'Tulemused puuduvad'in via else ''
    elif label=='KOOBAS':
        present=len(t.xpath('//a[contains(@href,"op=2")]'))
        n=re.search('Kokku ([0-9]+)',via)
        total=int(n[1])if n else ''
    else:
        present=len(set(t.xpath('//a[contains(@href,"?a=d")]/@href')))
        n=re.search('Results [0-9]+ kuni [0-9]+ +([0-9]+)',h)
        total=int(n[1])if n else ''
    return present,total
def export():
    q=allx();a=[];miss=[]
    for s,(label,ts,http,l,sha,url,path,term)in sorted(q.items()):
        ok=0
        if path.is_file()and int(l)==path.stat().st_size and digest(path)==sha:
            ok=1;t=html.fromstring(path.read_bytes().decode('utf-8','replace'))
            present,total=counts(label,t)
        else:
            present=total=''
            if http=='200':miss.append(s)
        a.append([label,s,term,ts[:10],http,present,total,ok,sha if ok else '',url])
    print('пропуск',len(miss),miss[:16])
    print(len(a),Counter((r[0],r[4])for r in a))
    out('source-search.csv',a,'каталог метка запрос проверка_UTC HTTP строк_на_странице всего_по_заголовку html_проверен SHA256 ссылка')
if __name__=='__main__':export()
