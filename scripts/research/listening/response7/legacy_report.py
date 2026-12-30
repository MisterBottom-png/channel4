"""Participant-free event counts, changes and all development safety checks."""
from pathlib import Path
import sys
from report import NAMES,load,write,stats,pct,values

def line(data,j,baseline,tolerance):
    x=data['info'][tolerance]
    original=baseline['info'][tolerance]
    b=x['body']
    s=b['total'] if j==0 else b['per'][j-1]
    sub=original['body']['total'] if j==0 else original['body']['per'][j-1]
    empty = b['missing']['count'] if j==0 else b['missing']['byClass'][j-1]
    rows={'seconds':b['seconds'],'negative_seconds':b['missing']['seconds'],'ref':s['reference'],
          'hits':s['hits'],'fp':s['extra'],'negative_fp':empty,'active_fp':s['extra']-empty,
          'base_hits':sub['hits'],'base_fp':sub['extra'],'bass_kick':x['bass'] if j in (0,1) else 0}
    assert sub['reference']==rows['ref']
    for label in ('ghost','pitchedOverlap','concurrent','strong','low'):
        v=x['recalls'].get(label,dict(positive=[0,0,0],matched=[0,0,0]))
        for source,dest in [('positive','ref'),('matched','hits')]:
            rows[label+'_'+dest]=sum(v[source]) if j==0 else v[source][j-1]
    return rows

def metrics(row):
    x=row
    assert x['hits']-x['base_hits']==x['gain']-x['lost']
    assert x['fp']-x['base_fp']==x['introduced']-x['removed']
    out={**row,**stats(x,x['seconds']),
          'negative_fp_min':pct(x['negative_fp'],x['negative_seconds'],60),
          'active_fp_min':pct(x['active_fp'],x['seconds']-x['negative_seconds'],60)}
    for label in ('ghost','pitchedOverlap','concurrent','strong','low'):
        out[label+'_pct']=pct(x[label+'_hits'],x[label+'_ref'])
    return out

def report(src,dest,label='legacy'):
    doc=load(src/(label+'-summary.json.gz'))
    control=doc['variants']['T6']['sets']
    assert len(control)==12
    summary=[]; combined=[]; detail=[]; trip=[]; limits=[]; shifts=[]; costs=[]; changes=[]
    for panel,r in doc['cost'].items():
        costs.append(dict(panel=panel,wall_ms=r['ms'],cpu_ms=r['cpu'],**r['cost']))
    for name,v in doc['variants'].items():
        safe=sum(int(q['safe']) for q in v['safe'])
        strict=sum(int(q['tough']) for q in v['safe'])
        for r in v['safe']:
            a,b,c=r['shift']
            shifts.append(dict(method=name,kick=a-1,snare=b-1,cymbal=c-1,
                               safe=r['safe'],strict=r['tough'],bass_kick=r['bass']))
        g=v['gates']
        q=g['q']
        limits.append(dict(method=name,original_pct=round(100*q['original'],6),harder_pct=round(100*q['broad'],6),
            kit_pct=round(100*q['kit']['f'],6),snare_P=round(100*q['snare']['p'],6),snare_R=round(100*q['snare']['r'],6),
            dense_pct=round(100*q['dense']['f'],6),dense_fp=q['dense']['extra'],
            ghost=q['ghost'],ghost_pct=pct(q['ghost'],684),empty_fp=q['mix']['empty'],
            active_fp=q['mix']['extra']-q['mix']['empty'],bass_kick=g['bass'],bass_target=g['target'],
            nominal=g['pass'],checks=safe,strict_checks=strict,**{'nominal_'+k:x for k,x in g['tough'].items()}))
        for w in ('50','25'):
            for j,family in enumerate(NAMES):
                u=[]
                for panel,data in v['sets'].items():
                    row=line(data,j,control[panel],w)
                    trace=v['diff'][panel][w]
                    for stat in ['gain','lost','moved','introduced','removed']:
                        row[stat]=sum(z[stat] for t in trace for i,z in enumerate(t['delta']) if j==0 or j==i+1)
                    ident=dict(ms=w,method=name,family=family)
                    detail.append({**ident,'panel':panel,**metrics(row)})
                    u.append(row)
                    if j>0:
                        for rec in trace:
                            delta=rec['delta'][j-1]
                            if any(delta[key] for key in ['gain','lost','moved','introduced','removed']):
                                changes.append({**ident,'panel':panel,'clip_index':rec['i'],**delta})
                    t=data['info'][w].get('triple')
                    if t:
                        if j==0:
                            trip.append(dict(ms=w,method=name,panel=panel,groups=t['groups'],complete=t['complete'],
                                 same_tick=t['same'],all_clean=t['causal'],no_extra=t['pure'],
                                 **{x+'_'+NAMES[k+1]:z for x in ('matched','clean','hallucination') for k,z in enumerate(t[x])}))
                all_=metrics(values(u))
                combined.append({**ident,**all_})
                if j==0:
                    assert all_['ref']==21719
                    if w=='50':
                        summary.append(dict(method=name,**{k:all_[k] for k in ('hits','gain','lost','fp','introduced','removed',
                          'precision_pct','recall_pct','f1_pct','fp_per_min')},nominal=g['pass'],checks=safe,strict=strict))
        print(name,summary[-1]['f1_pct'],summary[-1]['gain'],summary[-1]['introduced'],safe,strict,g['pass'])
    for suffix,data in [('',summary),('-family',combined),('-panels',detail),('-triples',trip),
                       ('-gates',limits),('-cuts',shifts),('-cost',costs),('-changes',changes)]:
        if data:
            write(dest/(label+suffix+'.csv'),data)

if __name__=='__main__':
    report(Path(sys.argv[1]),Path(sys.argv[2]),*sys.argv[3:])
