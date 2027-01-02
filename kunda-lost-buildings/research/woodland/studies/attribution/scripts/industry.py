"""Проверка лагерей и хозяйства. Сводка T77, просмотр фрагментов, открытые описи. Требуются исходники в OJ_WORK или download."""
from oj import *
from lxml import etree as et
import requests, ocr, sys, re
keys=[271038354,271045780,271048021,271049307,271050634,271051747,271052970,271188609]
pat=re.compile(r'\b(?:[KO][uü][nm]da|[K][uü][nm]d[aä]h?afen|[Oo][ji]a[ -]*k[üu]l|[Tt]oo[l1]se?|[T]o[l1]sburg|[Kk]u[nm]t?a\b|[Pp]aask|[Ww]esenbe[rg]|Rak[wv]ere|[ZC]ementf[abr]|[ZC]ementwerk|K[uü]ste[n -]*au[sß]bau)',re.I)
def main():
    ocr.rolls=W/'indroll'
    rows=[];hits=[]
    for k in keys:
        if 'download'in sys.argv:ocr.retrieve(k)
        z=ocr.readmeta(k);t0=t1=n=0
        for r,na,p,fn,url,t in ocr.pages(k):
            if fn.lower().endswith('.pdf'):continue
            t0+=1;t1+=int(bool(t.strip()))
            for m in pat.finditer(t):
                n+=1
                hits.append([r,na,p,' '.join(t[max(0,m.start()-87):m.end()+94].split())])
        rows.append((z['roll'],str(k),len(z['ids']),t0,t1,n))
    out('industry-rolls.csv',sorted(rows),'плёнка naId всего_файлов OCR_записей с_текстом совпадений')
    out(W/'industry-hits.csv',hits,'roll naId page context')
    print(len(rows),sum(r[3]for r in rows),sum(r[4]for r in rows),sum(r[5]for r in rows))
    sel=[];n=0
    for row in dt('orders-ead'):
        dest=W/'catalog'/row['file']
        if not dest.exists() and 'download'in sys.argv:
            dest.parent.mkdir(exist_ok=True,parents=True)
            resp=requests.get(row['url'],timeout=120);resp.raise_for_status()
            dest.write_bytes(resp.content)
        assert hashlib.sha256(dest.read_bytes()).hexdigest()==row['sha256']
        items=et.parse(str(dest)).findall('.//{*}c[@level="file"]')
        assert len(items)==int(row['n'])
        n+=len(items)
        for c in items:
            d=c.find('./{*}did')
            code=d.findtext('./{*}unitid','')
            t=' '.join(' '.join(d.itertext()).split())
            if re.search(r'(?i)Ojak[uü]la|[Kk]unda(\b|-)|Tolsburg|Toolse|Wesenberg|Rakvere|Viruma|[Kk]arepa|Zement[wdf]|Estland.*(Jud|estnische[rn] (?:Kriegsgef|Arbeite|Lager))|Vaivara|\bPort.?Kunda|\bAseri|Reval/2\b|[Kn]üstenbau in Estland',t) or re.search('R 50-I/39[1-6]$|91(-| )Reval/2$|RW 30/5[1-9]$',code):
                sel.append([code,c.get('id')[8:],t])
    out(W/'industry-selected.csv',sel,'code id text')
    print(n,len(sel))
if __name__=='__main__':main()
