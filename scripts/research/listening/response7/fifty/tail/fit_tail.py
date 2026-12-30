"""Fit the post-T6 tail heads. No development data or calibration here."""
from pathlib import Path
import csv
import resource
import sys
import numpy as np

from cases import assemble, here, fit
from optimize import distinct, fit_network, mine, Model
from lab50 import predict, write, sha, LOCK


def verify_gradient(x, t, fit_ids):
    """Check the handwritten backward pass on actual fitting proposals."""
    m = Model(x, fit_ids, (64, 16), 591331)
    sample = x[fit_ids[:96]]
    y = (t['event'][fit_ids[:96]] >= 0).astype('f4')
    z = m.forward(sample)
    g = m.gradients((z - y) / len(y))
    def value():
        return .5 * np.mean((m.forward(sample).astype('f8') - y) ** 2)
    errors = []
    for grad, param in zip(g, m.values, strict=True):
        i = np.unravel_index(np.argmax(np.abs(grad)), grad.shape)
        old = param[i]
        param[i] = old + .002
        upper = value()
        param[i] = old - .002
        lower = value()
        param[i] = old
        errors.append(abs((upper - lower) / .004 - float(grad[i])))
    assert max(errors) < .002, errors
    return max(errors)


def ranks(scores, t):
    """Rank one best proposal per recoverable target against every rival.

    Compute ranking statistics only. No threshold or operating point
    estimated from this split goes into an exported candidate.
    """
    good = t['event'] >= 0
    only = np.flatnonzero(good)
    events = distinct(scores, only, t['event'])
    unsafe = np.sort(-scores[~good])
    assert np.isfinite(scores).all()
    alone = t['weak'] & t['solo']
    stress = t['source'] == fit.index('stress-train')
    sets = dict(all=good, weak=t['weak'], isolatedWeak=alone,
                delayedIsolated=alone & t['delayed'], stressWeak=stress & t['weak'],
                stressIsolated=stress & alone, realSoft=t['soft'])
    result = {}
    for key, mask in sets.items():
        ids = events[mask[events]]
        if not len(ids):
            continue
        # A tie with a false rival counts against the target. The risk set
        # also includes ambiguous 25-50 ms candidates.
        n = np.searchsorted(unsafe, -scores[ids], side='right')
        result[key] = dict(events=len(ids), risk=len(unsafe),
                           minRivals=int(n.min()), medianRivals=float(np.median(n)),
                           betterThanAll=int((n == 0).sum()), withMargin=int((scores[ids] > -unsafe[0] + .25).sum()),
                           atMostTen=int((n <= 10).sum()), atMostHundred=int((n <= 100).sum()),
                           bestGap=float(scores[ids].max() + unsafe[0]))
    return result


def review(net, x, t, check):
    scores = np.empty(len(check))
    for a in range(0, len(check), 4096):
        i = check[a:a + 4096]
        scores[a:a + len(i)] = predict(net, x[i], np.full(len(i), .5))
    return ranks(scores, t[check])


def run(paths, out):
    names = ('tailScreen', 'tailRivals', 'tailGhost')
    assert all(not (out / (n + '.json')).exists() for n in names)
    x, t, panels = assemble(paths)
    allowed = np.flatnonzero(t['part'] != 2)
    check = np.flatnonzero(t['part'] == 2)
    assert len(allowed) + len(check) == len(t)
    err = verify_gradient(x, t, allowed)
    print('eligible', len(t), len(allowed), len(check), 'gradient', err, flush=True)
    rivals = mine(x, t)
    assert np.all(t['part'][rivals.errors] != 2) and np.all(t['part'][rivals.champions] != 2)
    record = dict(baseline=LOCK, panels=panels, fitting=len(allowed), check=len(check),
                  mining=rivals.records, maxGradientError=err, numpy=np.__version__,
                  code={p.name: sha(p.read_bytes()) for p in (here / 'cases.py', here / 'optimize.py',
                                                             here / 'fit_tail.py', here.parent / 'lab50.py')})
    models = {}
    for name in names:
        net, deviation = fit_network(x, t, allowed, name, rivals)
        write(out / (name + '.json'), net)
        models[name] = net
        record[name] = dict(digest=net['digest'], bytes=net['bytes'], maxFoldingError=deviation)
        print('sealed', name, net['bytes'], net['digest'], deviation, flush=True)
    # All choices have been serialized before scoring the internal check.
    rows = {'t6': ranks(t['prior'][check].astype('f8'), t[check])}
    for name, net in models.items():
        rows[name] = review(net, x, t, check)
    for name, analyses in rows.items():
        print(name, analyses['stressIsolated'], analyses['realSoft'], flush=True)
    record['diagnostics'] = rows
    record['peakKiB'] = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    print('peak RSS', record['peakKiB'], flush=True)
    write(out / 'training.json', record)
    with (out / 'training.csv').open('x', newline='') as stream:
        table = csv.writer(stream, lineterminator='\n')
        table.writerow(['model', 'subset', *rows['t6']['all'].keys()])
        for name, analyses in rows.items():
            for key, stats in analyses.items():
                table.writerow([name, key, *stats.values()])


if __name__ == '__main__':
    run(tuple(map(Path, sys.argv[1:4])), Path(sys.argv[4]))
