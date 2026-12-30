"""Aggregate training-only conditional support evidence for publication."""
import csv
import json
from pathlib import Path
import sys


def report(source, out):
    with source.open() as f:
        data = json.load(f)
    meta = data['meta']
    assert meta['mode'] == 'edits' and meta['groups'] == 23 and meta['seen'] == 151
    tests = data['rows']
    assert len(tests) == meta['total'] == 260
    with (out / 'training.csv').open('x', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        fields = ['gain', 'lost', 'moved', 'introduced', 'removed', 'central', 'triad']
        w.writerow(['subset', 'rule', 'ms', *fields])
        for name, view in data['counts'].items():
            for n, result in view.items():
                condition, ms = n.split('-')
                w.writerow([name, condition, ms, *[result[k] for k in fields]])
    with (out / 'illustration.csv').open('x', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['site', 'renders', 'target', 'original', 'drums', 'projected', 'early',
                    'late', 'afterSearch', 'afterSearchSamples', 'retained'])
        group = [r for r in tests if r['id'] == 30]
        assert len(group) == 32
        for i, t in enumerate(sorted(set(r['t'] for r in group))):
            a = [r for r in group if r['t'] == t]
            assert len(a) == 8 and len({r['mask'] for r in a}) == 8
            r = a[0]
            assert all(z['full'] == r['full'] and z['original'] == r['original'] for z in a)
            assert all(z['competitor'] == r['competitor'] for z in a)
            target = int(r['distance'] <= .0250001)
            assert bool(target) == (r['distance'] <= .0500001)
            q = r['full']
            values = [r['original'], r['known']['held'], q['held'], q['early'], q['late'], q['strict']]
            w.writerow([chr(ord('A') + i), len(a), target, *[round(v, 6) for v in values],
                        q['strictSamples'], round(q['retained'], 6)])
    print('With a competitor', sum(r['competitor'] is not None for r in tests),
          'of', len(tests), 'from', len(set(r['id'] for r in tests if r['competitor'] is not None)),
          'backgrounds')


if __name__ == '__main__':
    report(*map(Path, sys.argv[1:]))
