from hkrev import *
def localread():
    rows=dt('rolls')
    seen=set()
    for row in rows:
        k=row['плёнка'];n=row['naId']
        if not k.startswith('T1022-') or int(k[-4:])<2100 or n in seen:continue
        seen.add(n)
        if not (ocr.rolls/n).is_dir():continue
        for r,na,p,fn,u,s in pages(n):
            if fn.lower().endswith('.pdf'):continue
            yield r,na,p,' '.join(s.split())
if __name__=='__main__':
    pats={'typen':r'(?i)Unterst.{0,11}?(?:ty[pb]|[nN]r)[. :_-]{0,5}[124i]|(?:3|drei)[ -]*M(u|ü)ni[ .-]*[NM]isch|Muni[ ]*[- ]?auff.{1,2}llr|Typ[ .-]*[24].{0,6}(?:[oO]st|U[nm]t|Bun|Ma[nm]|Schutz)|(?:kl[e.]{0,4}|m[ia][rt]|Flak|Regel|Holz)[ -]?[Bb]au.{0,9}[Tt]yp|Zeichn.{0,14}Unterst.{0,12}?[Tt]yp','tolse':r'(?i)\b(?:[TtF][öo0]{1,2}[lijtc1][sßzfc5][eeaé]|[Tt][üoöa][oö]?[l1i][sz]b[eu]rg|[Kk]ar[eä]p[äae]|[VFW]a[iIlj][mn][pPb][eäüa]{1,3}|P[aä]tte|Vainupe|Tidri[kc]|[Kk]a[rs]e[sß]a|[OoQ][jil][aä][kK][iül]l[ae])','near':r'(?i)(?:Abbau|Lage|Hochleit|Absch[ue]|Ausbau|geschoss|Aufbau|[Ss]tütz|unterst.n|[Vv]erleg|westl|aufst|Karten|Scheinw|Zelt|[Bb]au|[Gg]leis).{0,45}(?:Bl[üu]cher|Kunda)|(?:Bl[üu]cher|Kunda).{0,58}(?:Abbau|Lage|Hochleit|Absch[ue]|Ausbau|geschoss|Aufbau|[Ss]tütz|unterst.n|[Vv]erleg|westl|aufst|Karten|Scheinw|Zelt|[Bb]au|[Gg]leis)|(?:Zweis[c]h|Drei[s]ch|Flakschutz|Nahverteidigung).{0,15}(?:[Kk]arte|Zeichn)'}
    fp={k:open('logs/wt'+k+'.tsv','w')for k in pats}
    pat={k:re.compile(q)for k,q in pats.items()}
    for r,na,p,t in localread():
        for k,g in pat.items():
            if k=='near' and not re.search('(?i)kunda|bl[üu]cher|[fF]lakschutz|Nahverteidigung',t): continue
            for m in g.finditer(t):
                print(r,na,p,m.group(),t[max(0,m.start()-80):m.end()+155],file=fp[k],sep='\t')
