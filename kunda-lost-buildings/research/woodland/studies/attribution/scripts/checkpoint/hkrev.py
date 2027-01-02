from ocr import *
import ocr
from pathlib import Path
from collections import Counter
import re
def allread():
   rows=dt('rolls')+dt('more-rolls')+dt('rear-rolls')+dt('industry-rolls')
   seen=set()
   for row in rows:
    num=row['naId']
    if num in seen:continue
    seen.add(num)
    a=next((W/k for k in ('rolls','addroll','rear','industry') if (W/k/num).is_dir()),None)
    if a is None:
        print('skip',num,flush=True)
        continue
    ocr.rolls=a
    for r,na,p,fn,u,s in pages(num):
     if fn.lower().endswith('.pdf'):continue
     yield r,na,p,' '.join(s.split())
def search():
 pat={
 'survey':r'(?i)St[üu]tzp(?:unkt)?\\.?[- (]+(?:[Kk]u[nm]d|[Aa]seri|[Tt]olse|[Tt]oolse)|\\b7\\s*[./]\\s*[/I1l]?\\s*(?:[A-Za-z. -]{0,18}?)5[3s]2\\b|(?:[Bb]l[üu]cher|[Kk]unda).{0,26}(?:[Ss]tellung|[pP]ak|[Ll]ageskizz|[Kk]arte|Kurgal|[Gg]el[äa]nde)|[Bb]l[üu]cher(?=[\\s/-]+[Kk]u)|(?:seemess|[Ss]tellung|[Pp]ak|[Ss]tellung|[Ff]lak).{0,17}\\b[Kk]unda\\b',
 'west':r'(?i)(?:\\b[vw][eé]stl\\w*\\.?|[wW]est|[nN]ordwest|[wW]\\.|S[üu]dw[.]?|s[üu]dwest|W\\b|SW|nw)[ .-]{1,6}(?:von )?(?:[kK]u[nm]d[aä]|[tT]oolse|[tT]olse|[Tt]olsburg)|[Kk]unda[- ][NW]*[wW]est|(?:[sS]elja|[sS]ell[iy]a|[sS]el[jy]a|[kK]ilmi).{0,28}[kK]unda|(?:[tT]olsb(?:urg|erg)|[tT]olsbach|[tT]oo?lse|O[jil]a[ -]?[kK][iüu]l[ae])\\b',
 'hk':r'(?i)(?:(?:\\b[hH][e. ]{0,5}[kK]|[Kk][üu]st\\w{0,14}|K[ .-]?[Bb]|\\bH\\s*\\.?\\s*K\\b|[Bb]att?\\w{0,4}).{0,17}?\\b(?:50[9g]|S09|5O9)|\\b50[9g]\\b.{0,17}?(?:K[üu]st|Battr|Kurgal|[Kk]unda)|[Kk]urgal(?:[loüu][wf]?)?|\\bH[ .]?[Kk][ .]?[bB][. -]?(?=50|5[O0]))',
 'plot':r'(?i)(?:\\b(?:[Vv]erteidigung[s-]?|[sS]tellung[s-]?|[ÜU]bersicht[s-]?|Bau[s-]?|[Ll]age[s-]?)(?:skizz[en]?|k[ao]rt[en])|(?:[fF]lak|[Ss]chein|[Kk][üu]sten?[bh]|[Mm]arine).{0,11}(?:[pP]lan|[kK]arte|[Ll]ageplan))',
 }
 patterns={k:re.compile(q.replace('\\\\','\\'))for k,q in pat.items()}
 out={k:open('logs/hk'+k+'.tsv','w')for k in pat};C=Counter()
 for r,na,p,s in allread():
    for k,g in patterns.items():
        if k=='plot'and not re.search('T1022|T314-101|T312-16',r):continue
        for m in g.finditer(s):
            print(r,na,p,m.group(),s[max(0,m.start()-63):m.end()+102],file=out[k],sep='\t')
            C[k]+=1
 print(C)
if __name__=='__main__':search()
