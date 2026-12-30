"""Reproduce the exact development choices from authorized local observations.
No access to hold-out predictions, inputs or labels. Writes only on --fit.
Use --verify to audit existing training outputs against the same recipe."""
from pathlib import Path
import argparse
import hashlib
import json
import os
import shlex
import subprocess
import sys

here = Path(__file__).parent
recipe = json.loads((here / 'fits.json').read_bytes())

def checked(path):
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest() != Path(str(path)+'.seal').read_text().strip():
        raise ValueError(f'Bad seal for {path.name}')
    return json.loads(raw)

def commands(root, mode):
    def run(script, *args):
        cmd = [sys.executable if script.endswith('.py') else 'node', str(here / script),
               str(root), *map(str, args)]
        if mode == 'verify':
            return
        print(shlex.join(cmd), flush=True)
        if mode == 'fit':
            subprocess.run(cmd, check=True, env=dict(os.environ, OMP_NUM_THREADS='1',
                OPENBLAS_NUM_THREADS='1', MKL_NUM_THREADS='1', PYTHONDONTWRITEBYTECODE='1'))
    seen = set()
    for group in recipe['groups']:
        ids = ['base'] if group['controls'] else []
        for label, h in group['fits'].items():
            if label in seen:
                raise ValueError('Repeated training label')
            if 'resume' in h:
                task = h['resume']
                if task['source'] not in seen:
                    raise ValueError('Unknown rehearsal source')
                run('harden.py', task['source'], label, task['amount'],
                    '--epochs',task['epochs'], '--rate',task['rate'], '--mode',task['mode'])
            else:
                config = {**recipe['base'], **h['options']}
                args = []
                for key, value in config.items():
                    if isinstance(value,bool):
                        if value:
                            args.append('--'+key)
                    else:
                        args.extend(['--'+key,value])
                run('train.py', label, *args)
            ids.append(label)
            seen.add(label)
            if mode != 'plan':
                row = checked(root / (label+'-trainmodel.json'))
                if 'resume' in h:
                    if any(row['rehearsal'][key] != value for key,value in task.items()):
                        raise ValueError('Rehearsal differs')
                elif row['config'] != config:
                    raise ValueError('Configuration differs')
        run('decision.py',group['id'],*ids)
        if mode != 'plan':
            table = checked(root / (group['id']+'.json'))
            got = list(dict.fromkeys(k.rsplit('-',1)[0] if 'source' in val else 'base'
                        for k,val in table['models'].items()))
            if got != ids:
                raise ValueError('Run order differs')
    if len(seen)!=43:
        raise ValueError('Missing development fit')
    run('nominate.py','registered',*[g['id'] for g in recipe['groups']])
    target = root/'registered.json'
    run('export.py',root/'registered-choice.json',target)
    forecasts = root/'registered-predicted.json'
    run('forecast.mjs',target,forecasts,'dev')
    run('score.mjs',target,forecasts,root/'registered-score.json')
    if mode != 'plan':
        if checked(target) != checked(here/'DECISION.json') or target.read_bytes() != (here/'DECISION.json').read_bytes():
            raise ValueError('Different development decision. Keep results separate. Do not edit the registry.')
        if checked(root/'registered-score.json')['registry'] != hashlib.sha256(target.read_bytes()).hexdigest():
            raise ValueError('Different TypeScript decision')
        print('Verified 43 configurations and exact registered selection')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work',type=Path)
    actions=parser.add_mutually_exclusive_group()
    actions.add_argument('--fit',action='store_true')
    actions.add_argument('--verify',action='store_true')
    options=parser.parse_args()
    commands(options.work, 'fit' if options.fit else 'verify' if options.verify else 'plan')
