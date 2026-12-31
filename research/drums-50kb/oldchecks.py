"""The old kind of checks, on the public overlap clips: a new detector may not add false hits or lose hits in any group, compared with T6.
(The original twelve private panels are not available here, so this repeats their rules, not their exact numbers.)"""
import numpy as np
from score import match,triples
def groups(rows,new,old):
    out=[]
    for kit in sorted({str(q['tag']['kit']) for q in rows}):
        for k,name in enumerate(('kick','snare','cymbal')):
            for what in('with drums','without drums','with bass'):
                nf=of=lost=won=n=0
                for q,a,b in zip(rows,new,old):
                    t=q['tag'];ref=triples(t['truth'])
                    if what=='with drums' and not t['mask'] or what=='without drums' and t['mask'] or what=='with bass' and not any(v.get('articulation')=='bass' for v in t['actors']):continue
                    A,B=match(ref[k],sorted(a[k])),match(ref[k],sorted(b[k]));ia,ib={i for i,_ in A},{i for i,_ in B};nf+=len(a[k])-len(A);of+=len(b[k])-len(B);lost+=len(ib-ia);won+=len(ia-ib);n+=1
                if n:out.append(dict(kit=kit,drum=name,clips=what,false_new=nf,false_old=of,hits_lost=lost,hits_won=won,ok_false=nf<=of,ok_strict=nf<=of and lost==0,ok_net=nf<=of and won>=lost))
    return out
def summary(rows,new,old):
    g=groups(rows,new,old);return dict(groups=len(g),no_more_false=sum(q['ok_false'] for q in g),and_no_net_loss=sum(q['ok_net'] for q in g),and_no_hit_lost=sum(q['ok_strict'] for q in g),false_kicks_with_bass=[sum(q[k] for q in g if q['drum']=='kick' and q['clips']=='with bass') for k in('false_new','false_old')],false_without_drums=[sum(q[k] for q in g if q['clips']=='without drums') for k in('false_new','false_old')],hits_lost=sum(q['hits_lost'] for q in g if q['clips']!='with bass'),hits_won=sum(q['hits_won'] for q in g if q['clips']!='with bass'),detail=g)
