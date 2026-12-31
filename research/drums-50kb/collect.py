"""Put all training results in one table: average and worst over seeds. usage: python collect.py DATA   (writes results/runs.json)"""
import json,sys,collections
from pathlib import Path
import numpy as np
D=Path(sys.argv[1]);out={};here=Path(__file__).parent
for f in sorted((D/'runs').glob('*/*.json')):
    kind,seed=f.stem.split('-');out.setdefault(f.parent.name,{}).setdefault(kind,{})[seed]=json.loads(f.read_text())
out={k:v for k,v in out.items() if k!='t0'};(here/'results').mkdir(exist_ok=True);(here/'results/runs.json').write_text(json.dumps(out,separators=(',',':')))
print(f'{"run":26s}{"":5s}seeds | score | drum_only | full_mix | clips | false/min | (average, worst)')
for k,v in out.items():
    for kind,s in v.items():
        g=lambda q:np.array([r[q] for r in s.values()]);p=lambda q:f'{g(q).mean():5.1f} {g(q).min():5.1f}'
        print(f"{k:26s}{kind:5s}{len(s)} | {g('score').mean():6.2f} {g('score').min():6.2f} | {p('drum')} | {p('mix')} | {p('clips')} | {g('fpm').mean():5.1f} {g('fpm').max():5.1f} | {'' if all(r['ok'] for r in s.values()) else 'over the limits'}")
