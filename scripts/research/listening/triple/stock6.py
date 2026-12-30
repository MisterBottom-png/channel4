"""Verify isolated, non-musical tests. Never download an input or expose
any held recording to a fit. The previous inventories must remain intact.
"""
import json,sys,os
from pathlib import Path
import numpy as np
here=Path(__file__).parent
sys.path.insert(0,str(here.parent/'quiet'))
from stock import read,store,audit,convert,sha,git
source=here/'sources.json'
assert sha(source.read_bytes())=='9e9a4c4ae7120685223499196f9c4e14c576904611a539a6439a9d35af026a83'
catalog=json.loads(source.read_text())
expected=dict(wilkinson='validation',drs='blind',muldjord='blind',fashion='validation',
              growly='blind',erhu='blind',osiris='blind')
def run(path,former):
    os.umask(0o077)
    private=path/'private'
    target=path/'stock'
    target.mkdir(mode=0o700,exist_ok=True)
    signals=[];seen=[];ancestors=[]
    for src in former:
        f=src/'inventory.json'
        ancestors.append(sha(f.read_bytes()))
        for row in read(f)['rows']:
            v=(src/(row['key']+'.f32')).read_bytes()
            assert sha(v)==row['key']
            signals.append(np.frombuffer(v,dtype='<f4'))
            seen.append(row)
    start=len(seen)
    assert start==772
    assert {k:m['fold'] for k,m in catalog.items()}==expected
    for name,spec in catalog.items():
        h=spec['licenseGit']
        notice=(private/h).read_bytes()
        assert git(notice)==h
        if name in ('wilkinson','drs','muldjord'):
            assert spec['license']=='CC-BY-4.0'
            assert notice.startswith(b'Attribution 4.0 International')
            assert {r['kind'] for r in spec['items']}=={'kick','snare','cymbals'}
            assert any(r['kind']=='snare' and r['velocity']=='low' for r in spec['items'])
        else:
            assert spec['license']=='CC0-1.0' and b'CC0 1.0 Universal' in notice
        for row in spec['items']:
            x=convert(row,(private/row['blob']).read_bytes(),target).astype('<f4')
            key=sha(x.tobytes())
            file=target/(key+'.f32')
            if file.exists():assert sha(file.read_bytes())==key
            else:file.open('xb').write(x.tobytes())
            signals.append(x)
            seen.append(dict(bank=name,fold=spec['fold'],length=len(x),key=key,
                       **{k:row[k] for k in ('blob','kind','category','velocity','mic','layer')}))
    assert len(seen)==start+196
    for col in ('key','blob'):assert len({x[col] for x in seen})==len(seen)
    for name in set(t['bank'] for t in seen):
        assert len({t['fold'] for t in seen if t['bank']==name})==1
    # Compare against every legacy split, even another previously held kit.
    # The two new blind kits have distinct sessions. Also check each new
    # source against all the others by giving it its own comparison ID.
    folds=[t if i<start else dict(t,fold='new/'+t['bank']) for i,t in enumerate(seen)]
    result=audit(signals,folds)
    print('Compared',result['pairs'],'max',result['top'][0][0],len(result['flags']),'flags')
    for s,i,j in result['flags'][:10]:print(s,seen[i]['bank'],seen[j]['bank'])
    assert not result['flags'],'possible cross-source duplicate'
    store(target/'inventory.json',dict(manifest=sha(source.read_bytes()),code=sha(Path(__file__).read_bytes()),
        parents=ancestors,rows=seen[start:],audit=result))

if __name__=='__main__':run(Path(sys.argv[1]),list(map(Path,sys.argv[2:])))
