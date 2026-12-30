"""Controlled model comparisons. The first index contains all policies
for a network, further entries can isolate actions without refitting it.
"""
from pathlib import Path
import sys
from collections import defaultdict
from lab50 import read,write,LOCK,sha
from wire import wire

def draft(folder,tag,screens,expand=False):
    bank=defaultdict(list)
    for screen in screens:
        selection=read(folder/(screen+'.json'))
        assert selection['baseline']==LOCK
        for row in selection['selected']:
            bank[row['head']].append(row)
    dest=folder/tag
    dest.mkdir(mode=0o700)
    summary={}
    for name,p in bank.items():
        assert len(set((x['action'],x['k']) for x in p))==len(p)
        family={x['k'] for x in p}
        actions=[x for x in p if x['useful']]
        if not actions:
            actions=[p[0]]
        summary[name]=wire(folder,dest,name,actions)
        if expand:
            for a in ('add','reject'):
                q=[x for x in actions if x['action']==a]
                if q and q!=actions:summary[name+'-'+a]=wire(folder,dest,name+'-'+a,q)
            if len(family)>1:
                for k in sorted(family):
                    q=[x for x in actions if x['k']==k]
                    if q and q!=actions:summary[name+'-'+str(k)]=wire(folder,dest,name+'-'+str(k),q)
        print(name,summary[name]['bytes'],summary[name]['packed'],len(actions),flush=True)
    write(dest/'index.json',dict(models=summary,baseline=LOCK,code=sha(Path(__file__).read_bytes())))
if __name__=='__main__':
    args=sys.argv[3:]
    draft(Path(sys.argv[1]),sys.argv[2],[n for n in args if n!='--expand'],'--expand' in args)
