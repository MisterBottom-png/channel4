"""Проверка двух независимых путей к аэрофотосъёмке. Веб-номер начинается с 1."""
from oj import *
from lxml import etree as et
import re,sys,time,subprocess
import requests
BASE='https://wwii.germandocsinrussia.org'
def local(file,url):
    f=W/file
    if not f.exists() and '--download' in sys.argv:
        f.parent.mkdir(parents=True,exist_ok=True)
        r=requests.get(url,timeout=90)
        r.raise_for_status()
        f.write_bytes(r.content)
        time.sleep(0.65)
    if not f.is_file():raise FileNotFoundError(f)
    return f
def entries(f):
    for c in et.parse(str(f)).findall('.//{*}c[@level="file"]'):
        d=c.find('./{*}did')
        if d is None:continue
        def tx(k):
            node=d.find('{*}'+k)
            return ' '.join(' '.join(node.itertext()).split()) if node is not None else ''
        parent=[o.findtext('./{*}did/{*}unittitle','')for o in c.iterancestors() if o.tag.endswith('}c')]
        refs=' '.join(z.get('{http://www.w3.org/1999/xlink}href','')for z in c.findall('.//{*}extref'))
        yield dict(code=tx('unitid'),title=tx('unittitle'),date=tx('unitdate'),
            old=' '.join((u.text or '')for u in d.findall('{*}unitid')[1:]),
            note=(tx('abstract')+' '+tx('note')).strip(),parent=' / '.join(parent),id=c.get('id')[8:],
            refs=refs,dao=len(c.findall('.//{*}dao')),daogrp=len(c.findall('.//{*}daogrp')))
def index():
    rows=[]; total=0
    pat=r'(?i)\bKunda\b|Kundabucht|Ojak.{0,3}la|Toolse'
    check=r'RL 2-II/(122[578]|1382K)|RL 7-1/(66|100|102)|RL 10/838|RH 24-43/10[567]|RH 46/3|RM 8/1388K'
    for b in dt('ead-books'):
        f=local('catalog/'+b['file'],b['url'])
        if digest(f)!=b['sha256']:print('Редакция изменилась',b['file'])
        for d in entries(f):
            total+=1
            hit=bool(re.search(pat,' '.join(list(d.values())[:6])))
            if hit or re.fullmatch('BArch ('+check+')',d['code']):
                rows.append(dict(file=f.name,match=int(hit),**d))
    out('ead.csv',rows)
    print(total,'записей. Совпадения', [r['code']for r in rows if r['match']])
def scans():
    doc=local('catalog/gav2539',BASE+'/ru/nodes/2539')
    a=json.loads(re.search(r'\n  pages: (\[.+\])',doc.read_text())[1])
    log=[]
    for j in range(255,415):
        link=BASE+'/pages/%s/zooms/7'%a[j-1]['id']
        p=local('avia/gav2539_%03d_7.jpg'%j,link)
        if not p.read_bytes().startswith(b'\xff\xd8'):raise ValueError(p)
        log.append([j,a[j-1]['id'],link,digest(p)])
        if '--ocr' in sys.argv:
            # Tesseract 5, немецкий словарь, затем смотреть сам лист.
            subprocess.run(['tesseract',str(p),str(p.with_suffix('')),'-l','deu','--psm','6'],check=True)
            for s in p.with_suffix('.txt').read_text().splitlines():
                if re.search(r'(?i)\bK[uü][nm]da|Oja.?k|Tol[se]|Tools|Wesenber',s):print(j,s)
    out('aviation.csv',log,'frame id url sha256')
if __name__=='__main__':
    index()
    scans()
