"""Only after a blinded shortlist, create the ungradable pilot registry.
Recheck every choice with the JS classifier before locking for test."""
from pathlib import Path
import sys
from study import store
from rank import rank
root=Path(sys.argv[1])
prefix=sys.argv[2]
inputs=sys.argv[3:]
result=rank(root,inputs)
print('Development choice',result['pick'])
lookup={r['key'][1]:r['key'][0] for r in result['records']}
choice=result['pick']['key']
source=choice[1].rsplit('-',1)[0]
def pick(label,format='i8',mode='platt'):
    key=label+'-'+format
    return [lookup[key],key,mode]

# These controls isolate a single change per pair under the same seed.
# No choice, even if better on a blind set, can replace primary after lock.
roster={'candidate':choice}
for precision,tag in [('f32','full'),('f16','half'),('i8','byte')]:
    parts=pick(source,precision,choice[-1])
    if parts!=choice:roster[tag]=parts
roster['calibration']=pick(source,choice[1].rsplit('-',1)[1],
    'natural' if choice[-1]=='platt' else 'platt')
for name in ['regular','lean0','lean4','plain','balanced','focal','plain-legacy','plain-unmined',
             'plain-clean','plain-first','no-fx','no-mask','plain-no-extra','no-period',
             'no-flat','no-flux','no-envelope','no-colour','short','negative','uniform','reh1']:
    entry=pick(name)
    if entry not in roster.values():roster[name]=entry
store(root/(prefix+'-ranks.json'),result)
store(root/(prefix+'-choice.json'),{'primary':'candidate','ablation':roster})
print('Configurations',len(result['records']),'eligible',sum(t['canChoose'] for t in result['records']),
      'controls plus new trials',len(roster)+4)
