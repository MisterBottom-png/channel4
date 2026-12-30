"""One refit restores both missing nonmusical training augmentations.
Never include a transfer, reserve case or validation sequence in training."""
from pathlib import Path
import numpy as np
import sys, json, platform
from fit import digest, load, fit
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('controls', Path(__file__).with_name('responses-fit.py'))
controls = module_from_spec(spec)
spec.loader.exec_module(controls)

if __name__ == '__main__':
    base, dest = sys.argv[1:3]
    source = lambda name: Path(base) / (name+'.json')
    a, ha = load(source('burst1-train-target'),'train')
    b, hb = controls.broad(source('broad-train-target'),'train')
    av, hav = load(source('burst1-validation-target'),'validation')
    bv, hbv = controls.broad(source('broad-validation-target'),'validation')
    tight, ht = load(source('tough'),'train')
    wide, hw = load(source('wide'),'train')
    original = json.loads(source('burst3-model').read_text())
    assert [ht,hw]==original['augmentation'] and ha==original['training']
    both = a+tight+wide+b
    models = {}
    for key, train, width in [('safe14',both,14),('safe28',both,28),('twice28',both+b,28)]:
        models[key] = trained = fit(train,av+bv,'wide',width)
        print(key,trained['count'],trained['best'],trained['precision']['float16'],flush=True)
    data = {'training':[ha,ht,hw,hb],'validation':[hav,hbv],'seed':45102,
            'code':[digest(p.read_bytes()) for p in (Path(__file__),Path(__file__).with_name('fit.py'),Path(spec.origin))],
            'numpy':np.__version__,'python':platform.python_version(),'models':models}
    with open(dest,'x') as out:
        json.dump(data,out,allow_nan=False)
    print('model',digest(Path(dest).read_bytes()))
