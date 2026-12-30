"""Publish the pilot and a compact, event-free table for the phase checks."""
import json, csv, sys, hashlib
from pathlib import Path
src, target = map(Path, sys.argv[1:3])
raw=src.read_bytes()
assert hashlib.sha256(raw).hexdigest()==Path(str(src)+'.seal').read_text().strip()
q=json.loads(raw)
for file,expected in q['hashes'].items():
    assert hashlib.sha256((Path(__file__).parent/file).read_bytes()).hexdigest()==expected
assert len(q['rows'])==48
header=['tolerance_ms','variant','class','references','hits','miss','new_hits','lost_hits','fp','added_fp','removed_fp','precision_pct','recall_pct','f1_pct','fp_per_min','targets','raw','clean','clean_pct','added_clean','lost_clean','absent_fp','complete','same_tick','controlled']
def rowsheet(w,v):
    c=v['trio']
    for k,t in enumerate([v['all']]+v['lines']):
        tp,ref,fp=t['hits'],t['ref'],t['fp']
        yield [w,method,['All','Kick','Snare','Cymbal'][k],ref,tp,ref-tp,t['gain'],t['lost'],fp,t['introduced'],t['removed'],*(round(u,5) for u in (100*tp/(tp+fp),100*tp/ref,200*tp/(tp+fp+ref),60*fp/v['seconds'])),t['targets'],t['raw'],t['recovered'],round(100*t['recovered']/t['targets'],5),t['plus'],t['minus'],t['falseResponse'],*([c['complete'],c['same'],c['confirmed']] if k==0 else ['','',''])]
with (target/'phase-training.csv').open('w',newline='') as f:
    writer=csv.writer(f,lineterminator='\n')
    writer.writerow(header)
    for window in ('50','25'):
        for method,v in q['scores'][window].items():
            for r in rowsheet(window,v):
                assert len(r)==len(header)
                writer.writerow(r)
print('Rows published',len(q['scores']['50'])*8)
