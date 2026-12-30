"""Emit only aggregate training and development diagnostics from sealed outputs."""
import csv
import hashlib
import json
from pathlib import Path
import sys


def load(path):
    data = path.read_bytes()
    assert hashlib.sha256(data).hexdigest() == Path(str(path) + '.seal').read_text().strip()
    return json.loads(data)


def table(out, filename, fields, rows):
    with (out / filename).open('x', newline='') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerow(fields.split())
        for row in rows:
            assert len(row) == len(fields.split())
            writer.writerow(row)


def summarize(source, out):
    checks = load(source / 'check.json')
    selection = load(source / 'columns.json')
    assert checks['times'] == [50, 25] and checks['gate'] == .25
    assert list(checks['panels'])[-2:] == ['add-dev', 'kit-dev']
    fits = []
    train = None
    for name, digest in checks['digests'].items():
        model = load(source / (name + '.json'))
        record = load(source / (name + '-fit.json'))
        assert record['model'] == model['digest'] == digest
        assert record['baseline'] == checks['baseline'] == model['baseline'] == selection['baseline']
        assert record['columns'] == hashlib.sha256((source / 'columns.json').read_bytes()).hexdigest()
        assert record['code']['fit_cymbal.py'] == hashlib.sha256(
            Path(__file__).with_name('fit_cymbal.py').read_bytes()).hexdigest()
        if train is None:
            train = record['sources']
        assert train == record['sources']
        fits.append([name, model['bytes'], record['total'], record['blocks'],
                     *[f"{record['loss'][i]:.6f}" for i in [0, 8, 17]], digest])
    assert len(train) == 14 and len(checks['panels']) == 12
    table(out, 'fits.csv', 'head bytes candidates groupsPerStep loss1 loss9 loss18 payloadSHA256', fits)
    rows = []
    for key, r in train.items():
        subset = selection['sources'].get(key, {})
        if subset:
            assert subset['digest'] == r['digests']
        sizes = subset.get('counts', {})
        rows.append([key, r['size'], r['kept'], r['hits'], r['near'], *r['strata'],
                     *[sizes.get(k, 0) for k in ('attacks', 'overlap', 'decay', 'paired', 'triple')]])
    table(out, 'training.csv',
          'panel total kept within23 closest drumless decay other screenAttacks screenOverlap screenDecay pairs full',
          rows)

    controls = []
    for panel, heads in checks['paired'].items():
        for name, item in heads.items():
            controls.append([panel, name, item['groups'], *[item[s][k] for s in ('overall', 'ringing')
                             for k in ('comparable', 'higher', 'higherThanAll')]])
    table(out, 'controls.csv', 'panel head groups valid over3 overAll ringValid ringOver3 ringOverAll', controls)

    ranking, development = [], []
    for t in checks['tests']:
        order = 'T6' if t['name'] == 'T6' else ('head' if t['rate'] == 1. else 'head+0.5T6')
        name = t['name']
        ranking.append([name, order, t['reachable'], *[t['ranking'][str(ms)]['firstNegative'] - 1
                                                      for ms in checks['times']]])
        assert t['fields'] == ['calls', 'matched', 'concurrent', 'full', 'clean', 'omissions',
                               'activeExtra', 'emptyExtra']
        for j, k in enumerate(checks['budgets']):
            for i, ms in enumerate(checks['times']):
                if not k:
                    continue
                d = [v - base for v, base in zip(t['counts'][j][i], t['counts'][0][i], strict=True)]
                assert d[0] == d[1] + d[6] + d[7]
                panels = list(zip(t['panelTable'][j][i], t['panelTable'][0][i], strict=True))
                def failed(a, b):
                    return (a[1] - a[2] - a[3] > b[1] - b[2] - b[3] or a[3] > b[3] or a[7] > b[7])
                development.append([name, order, k, t['sizes'][j - 1], ms,
                                    t['ranking'][str(ms)]['atBudget'][j - 1], *d,
                                    *[a[6] - b[6] for a, b in panels[-2:]],
                                    sum(failed(a, b) for a, b in panels)])
    table(out, 'ranking.csv', 'head order eligible prefix50 prefix25', ranking)
    table(out, 'development.csv',
          'head order budget admitted ms inWindow calls matches concurrent triple clean omitted '
          'activeExtra emptyExtra tripleAdd tripleKit panelsOverLimit', development)


if __name__ == '__main__':
    summarize(*map(Path, sys.argv[1:]))
