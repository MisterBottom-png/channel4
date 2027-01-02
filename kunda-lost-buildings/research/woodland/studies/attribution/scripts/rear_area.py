"""Проверка штаба-получателя и журнала 12-й танковой дивизии. Первый отбор по OCR, последующая сверка по изображениям."""
from oj import *
import ocr,sys,re
extra=['232474440','232475680','232482307','232483309','232489362','232490364','232490694','232491696']
rules={
 'варианты_названий':re.compile(r'\b(?:K[üuim][mn]da|O[jiya][ae][ -]*K[üu][lI1]a|Too?ls[eä]|Tolsburg|Mahu|P[aä][aä]?s[kK][üu]la|[Rr]utja|Karepa)\b',re.I),
 'строительство':re.compile(r'Lichtpause|Stützpunktbau|Bunker|K[üu]sten(?:befestigung|schutz|verteid|bau)|Sch[üu]tz.{1,14}94\b|Re[gq]t\.?.{0,6}\b94\b|F\.?\s*K\.?\s*238\b',re.I),
 'учения':re.compile(r'(?:Übungs|[UÜ]bung|Lager|Biwak|Standort|Quartier|Verlegung|Stützpunkt|Artillerie|Artl\.)[\s-]*?(?:plan|platz|gelände|raum|bericht|skizze|karte|bahn|anlage|bau|haus|wiese|stand|orte?|übersicht)|Gefechts[\s-]*[Ss]chie|Scharf[\s-]*schie|Ers\.?\s*-?\s*Btl\.\s*[1I]2(?:/2)?|Feldersatz|(?:Feld|F\. ?)[\s-]*[Ee]rs\w*.{0,7}(?:Btl|Ba[t1])|Biwak|Zeltun|K[.r][ -]*22(?!\d)|Krad\w*.{0,17}22(?!\d)|Buntrock|Ballest|Wese[nb][bp]erg',re.I),
}
def run():
    rows=[];items=[]
    for base in ('rear','rolls','addroll'):
        ocr.rolls=W/base
        if base=='rear':selected=extra
        else:selected=[r['naId'] for r in dt('rolls'if base=='rolls'else 'more-rolls')if r['плёнка']in ('T315-0629','T315-0630','T315-1604','T315-1605')]
        for na in selected:
            if 'download'in sys.argv:ocr.retrieve(na)
            meta=ocr.readmeta(na)
            counts={k:0 for k in rules}
            total=readable=0
            for roll,na,p,fn,url,t in ocr.pages(na):
                if not fn.lower().endswith(('.tif','.tiff','.jpg','.jpeg','.png')):continue
                total+=1
                t=' '.join(t.split())
                if not t:continue
                readable+=1
                for k,rx in rules.items():
                    m=rx.search(t)
                    if m:
                        counts[k]+=1
                        items.append([roll,na,p,k,t[max(0,m.start()-62):m.end()+94]])
            rows.append([meta['roll'],na,base,total,readable,*counts.values()])
    out('rear-rolls.csv',sorted(rows),['плёнка','naId','папка','кадры','с_текстом',*rules])
    out(W/'rear-candidates.csv',items,'roll naId page test excerpt')
    a=np.array([r[3:]for r in rows if r[2]=='rear'])
    print('Новые материалы T501',a.sum(axis=0))
if __name__=='__main__':run()
