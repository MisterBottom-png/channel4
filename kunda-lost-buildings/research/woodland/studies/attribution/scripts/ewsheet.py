"""Проверка покрытия II-37. Сервис исторических карт, кэшируются только короткие метаданные."""
from oj import *
import requests,re,urllib.parse
url='https://kaart.maaamet.ee/wms/ajalooline?'
def sheet(e,n,pre='ew',refresh=False):
    key=W/'catalog'/f'{pre}_sheet{int(e)}_{int(n)}.txt'
    key.parent.mkdir(parents=True,exist_ok=True)
    s=1 if pre=='ew' else 3
    b=f'{int(e)-100*s},{int(n)-100*s},{int(e)+100*s},{int(n)+100*s}'
    layer=pre+'_25T_info'
    q=url+urllib.parse.urlencode(dict(service='WMS',version='1.1.1',request='GetFeatureInfo',srs='EPSG:3301',layers=layer,styles='',format='image/png',bbox=b,width=200,height=200,query_layers=layer,x=100,y=100,info_format='text/plain',feature_count=8))
    if not key.exists() or refresh:
        r=requests.get(q,timeout=44)
        r.raise_for_status()
        assert 'AASTA' in r.text,(pre,e,n,r.text[:212])
        key.write_bytes(r.content)
    text=key.read_text()
    year=re.findall(r"AASTA: '([^']+)'",text)
    sheets=re.findall(r"(?:NR|RUUT): '([^']+)'",text)
    return ('/'.join(sheets),'/'.join(year),q)
if __name__=='__main__':
    rows=[]
    def add(k,e,n,pre='ew'):
        s,y,url=sheet(e,n,pre)
        rows.append([k,pre,int(e),int(n),s,y,url])
        return s
    for k in names:add(k,*xy[k])
    for e in [640350,640420,640920]:
        a,b=6597650,6598500
        assert add('низ',e,a)=='III-37' and add('верх',e,b)=='II-37'
        while b-a>3:
            j=(a+b)//2
            if 'II-37'==add('стык',e,j):b=j
            else:a=j
        print(e,a,b)
    for k,p in [('берег', (640940,6599872)),('север',xy['N3']),('юг',xy['G'])]:add(k,*p,'nltopo_vanem')
    # Проверочные точки выбраны приблизительно в районе одноимённых населённых пунктов.
    for name,p in {'Vainupea':(26.263,59.577),'Mahu':(26.680,59.54),'Kunda':(26.539,59.506),'Altja':(26.109,59.58),'Kuusalu':(25.44,59.44),'Toila':(27.506,59.426),'Viru-Nigula':(26.69,59.445),'Narva':(28.19,59.382),'Narva-Jõesuu':(28.04,59.46)}.items():
        add(name,*toEN.transform(*p))
    out('ew-sheets.csv',rows,'id map E_m N_m sheet year url')
    # Линейная оценка стыка по средним двум элементам изолированных интервалов.
    out('ew-cover.csv',[[k,round(6598410.5+.038*(xy[k][0]-640420)-xy[k][1]),rows[i][4]] for i,k in enumerate(names)], 'id south_from_border_m sheet')
    print([(a[0],a[4])for a in rows[:25]])
