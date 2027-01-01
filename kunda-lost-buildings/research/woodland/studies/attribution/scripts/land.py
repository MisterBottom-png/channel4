"""Дополнительные плёнки и поиск по сухопутным частям. Контексты OCR остаются во временной папке."""
from oj import *
import ocr, re, sys
terms=[
 r'\b(?:[O0][ijy][aei][\s-]*[KkI][üuai][lI1]{1,2}[ae]?|[Tt][o0äa][0ols][üel][sze][ea]?|[Tt]ol[sß]b[uü]r[gq]|K[uü][nm]da[-\s]?(?:Bucht|Mühle|Hafen)?|[Pp][aä]as[kK][üu]la|[Kk]ong[la][aä]|Tols?e[- ]*[Bb]ach|Kunda[.\s]?[Ff]lu[ßs][s]?)\b',
 r'\b(?:69[o0][.,\s]+(?:pi|pion)|(?:Pi|Pion).{0,26}?\b69[o0]|Stellun[gq][s\s-]*bau(?:k[au]rte|kart|plan)|Kaiser\b|[AE]beling\b|Lager[\s-]+Ku[nm]|[sS][il]ch\w*\.?[ -]?(?:Rgt\.?|Regt\.?|Reg\.?|Regim\w*)[\s.-]*[1I][1I]3|Ge[l1][äa]ndebeurteilung)',
 r'\b(?:Ar(?:[ou]k[üiu]la|[uü])|Kabeli|P[aä]a?ss?[- ]?K[üiu]la|Ki[wv]i[kh][üiu]la|[üu]htna|Kohala|Pehka|Vara[nv]gu|[ZT]e[sß]ch[ae])\b',
 r'\b(?:Flak.{0,30}7[12][80]|7[12][08].{0,26}Flak|Zement(?:[a-z-]{0,3}W[ae]rk|fabrik)|Bildheft.{0,20}neuzeit|K[uiül]st[eo]n[ -]*[Ss]t?rei[fſ]|[Kk][üu]st[eo]n[ -]*[Zz]one|[Kk][üu]st[eo]n[ -]*[Nn][äa]he|2[\s-]*[Kk][Mm].{0,19}K[üu]st|Bauzustand|Pendelskizz|Kartenmeldung|Karten[\s-]*Pause|Ausbaukarten?|Stellungskart|Plan[\s-]*pausen?|Fertig[\s-]*[gq]estell.{0,42}(?:karte|pause|eintr))',
 r'\b(?:Benner|B[eöo]nner|[VWF][öoõü][sßz][uv][,\s.-]|K[au][nm]da|Herrenhaus|Auffanglager|Sammellager|Barackenlag|Hiwi[^ ]{0,6}[ -]?Lager|Hilfswillige.{0,12}lager|Ausbildungs[ -]*Lager|Selbstschutz[ -]*(?:Batl|Bt|Bataill))'
]
def more():
    ocr.rolls=W/'addroll'
    if 'download'in sys.argv:
        for r in dt('more-rolls'):ocr.retrieve(r['naId'])
    if (T/'more-rolls.csv').exists():
        assert all((ocr.rolls/r['naId']/'meta.gz').exists()for r in dt('more-rolls'))
    rows=[]
    for d in ocr.rolls.glob('[0-9]*'):
        if not (d/'meta.gz').is_file():continue
        z=ocr.readmeta(d.name)
        s=[s for r,na,p,fn,u,s in ocr.pages(d.name) if not fn.lower().endswith('.pdf')]
        rows.append([z['roll'],d.name,len(z['ids']),len(s),sum(bool(t.strip())for t in s)])
    assert rows and not (set(r['naId']for r in dt('rolls'))&{r[1] for r in rows})
    out('more-rolls.csv',sorted(rows),'плёнка naId всего_файлов OCR_записей с_текстом')
    print(len(rows),sum(r[3]for r in rows),sum(r[4]for r in rows))
def search():
    # Стандартизированная выборка для перепроверки разных разведочных запросов.
    pats=[re.compile(t,re.I) for t in terms]
    with (W/'land-hits.csv').open('w',newline='',encoding='utf8')as f:
        writer=csv.writer(f)
        writer.writerow(['плёнка','naId','кадр','запрос','контекст','url'])
        for table,folder in [('rolls','rolls'),('more-rolls','addroll')]:
            ocr.rolls=W/folder
            for row in dt(table):
                if row['плёнка'].startswith('T1022'):continue
                for r,na,p,fn,u,s in ocr.pages(row['naId']):
                    if fn.lower().endswith('.pdf'):continue
                    s=' '.join(s.split())
                    for i,pat in enumerate(pats,1):
                        if i==5 and not r.startswith('T315-160'):continue
                        for z in pat.finditer(s):writer.writerow([r,na,p,i,s[max(0,z.start()-76):z.end()+92],u])
if __name__=='__main__':
    more()
    if 'search' in sys.argv:search()
