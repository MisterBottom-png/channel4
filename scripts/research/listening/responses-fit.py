"""Only combined development controls. Never allow the external bank, old
reserve or held response curves into model selection. Use the same optimizer."""
from pathlib import Path
import numpy as np
import sys, json, platform
from fit import digest, load, fit


def broad(path, fold):
    raw = Path(path).read_bytes()
    assert digest(raw) == Path(str(path)+'.seal').read_text().strip()
    data = json.loads(raw)
    assert data['fold'] == fold
    seeds = [x['seed'] for x in data['rows']]
    assert seeds == list(range(41001,41097) if fold=='train' else range(42001,42033))
    return data['rows'], digest(raw)


if __name__ == '__main__':
    old, new, dest = sys.argv[1:4]
    a, ha = load(old+'-train-target.json','train')
    b, hb = broad(new+'-train-target.json','train')
    av, hav = load(old+'-validation-target.json','validation')
    bv, hbv = broad(new+'-validation-target.json','validation')
    models = {}
    for key, train, valid, width in [('new14',b,bv,14),('both14',a+b,av+bv,14),
            ('both28',a+b,av+bv,28),('more14',a+a+b,av+bv,14),
            ('broad14',a+b+b,av+bv,14),('both0',a+b,av+bv,0)]:
        models[key] = trained = fit(train,valid,'wide',width)
        print(key,trained['count'],trained['best'],trained['precision']['float16'],flush=True)
    data = {'training':[ha,hb],'validation':[hav,hbv],'seed':45102,
            'code':[digest(p.read_bytes()) for p in (Path(__file__),Path(__file__).with_name('fit.py'))],
            'numpy':np.__version__,'python':platform.python_version(),'models':models}
    with open(dest,'x') as out:
        json.dump(data,out,allow_nan=False)
    print('model',digest(Path(dest).read_bytes()))
