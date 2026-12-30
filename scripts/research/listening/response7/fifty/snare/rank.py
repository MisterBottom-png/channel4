"""Addition-only ranking diagnostics over the authorized development split."""
import gc
import resource
import sys
from pathlib import Path

import numpy as np

from examples import extract, here, protect
from lab50 import panel, dev, cuts, predict, read, write, sha
from measure6 import Score, CALL, HIT, NEG, WEAK, OVER, ALL, ABSENT, CLEAN


def points():
    # A score threshold is applied to net + (1 - rate) * T6 log odds.
    # Compare independent evidence with two fixed logit mixtures. The
    # application still uses the original maximum log-odds correction.
    cut = np.log(cuts[1] / (1. - cuts[1]))
    levels = np.r_[np.arange(-3., 7.01, .20), 7.5, 8., 9., 10., 11., 12.]
    # Give the lower-cutoff control fine resolution just below the protected
    # threshold, where one coarse step can admit many alarms at once.
    low = np.array([.5599, .5595, .559, .558, .557, .556, .555, .553, .551,
                    .547, .543, .539, .535, .530, .525, .520, .515, .510, .505])
    return np.array([[0.] * 7] + [[t - cut, 1., 0., 0., 0., r, 0.]
          for r in (1., .5, 0.) for t in levels] +
          [[np.log(p / (1. - p)) - cut, 1., 0., 0., 0., 1., 0.] for p in low])


def wire_subsets(b, s):
    """Keep entire rows when separating soft, scaled and absent controls."""
    hit = np.zeros(b.n, bool)
    hit[s.keep] = True
    nonempty = np.r_[0, np.cumsum(hit)]
    labels = [r['intervention'] for r, (a, z) in zip(b.rows, b.bounds, strict=True)
              if nonempty[z] > nonempty[a]]
    assert len(labels) == len(s.info)
    # Count direct contacts only. In each selected clip, earlier background
    # strikes still participate in the ordinary one-to-one assignment.
    target = np.array([int(any(a.get('role') == 'direct' and a['kind'] == 1
                               and a['time'] == t for a in row['actors']))
                      for row in b.rows for t in sorted(t for k, t in row['truth'] if k == 1)])
    assert len(target) == len(s.truth)
    s.truth[:, 1] = target
    return {k: np.array(labels) == k for k in ('absent', 'soft', 'scaled')}


def assess(paths, folder, names):
    models = {n: read(folder / (n + '.json')) for n in names}
    for net in models.values():
        assert net['k'] == 1 and net['bytes'] <= 11700
    grid = points()
    logs = {n: [] for n in ['lowerCut', *names]}
    wires = {}
    for tag in dev:
        b = panel(*paths, tag)
        assert not b.training
        s = Score(b, 1)
        hold = protect(b)
        groups = wire_subsets(b, s) if tag == 'wire-dev' else {}
        for n in logs:
            p = b.p[:, 1]
            if n == 'lowerCut':
                z = np.log((p + 1e-8) / (1 - p + 1e-8)).clip(-14, 14)
            else:
                net = models[n]
                chosen = s.keep[~hold[s.keep]]
                data = np.empty((len(chosen), len(net['columns'])), 'f4')
                extract(b, chosen, net['columns'], data)
                z = np.full(b.n, -100.)
                for j in range(0, len(chosen), 4096):
                    ids = chosen[j:j + 4096]
                    z[ids] = predict(net, data[j:j + 4096], p[ids])
                del data
            z[hold] = -100.
            counts = s.score(z, grid)
            logs[n].append(counts)
            if groups:
                info, center = s.info, s.center
                wires[n] = {}
                for g, take in groups.items():
                    s.info, s.center = info[take], center[take]
                    wires[n][g] = s.score(z, grid)
                s.info, s.center = info, center
        print('development', tag, logs['lowerCut'][-1][0].tolist(), flush=True)
        del s, b
        gc.collect()
    result = {}
    for n, rows in logs.items():
        x = np.stack(rows, axis=1)
        d = x - x[:1]
        assert np.all(d[:, :, HIT] >= 0)
        extras = d[:, :, CALL] - d[:, :, HIT]
        drumless = d[:, :, NEG]
        assert np.all(extras >= drumless) and np.all(drumless >= 0)
        extra = extras.sum(1)
        hits = d[:, :, HIT].sum(1)
        triples = d[:, 10:, ALL].sum(1)
        weak = d[:, 6, WEAK]
        print(n, 'nominal T6, then comparison by extra snare budget', flush=True)
        def operating_point(i):
            change = dict(grid=grid[i].tolist(), hits=int(hits[i]), extras=int(extra[i]),
                          weak=int(weak[i]), dense=int(d[i, 3, HIT]), triples=int(triples[i]),
                          cleanTriples=int(d[i, 10:, CLEAN].sum()),
                          removedSnareAlarms=int(d[i, 10:, ABSENT].sum()),
                          overlap=int(d[i, :, OVER].sum()), drumless=int(drumless[i].sum()))
            for label, w in wires[n].items():
                delta = w[i] - w[0]
                change[label] = dict(direct=int(delta[WEAK]), extras=int(delta[CALL] - delta[HIT]))
            print(change, flush=True)
            return change
        summary = {}
        for limit in (0, 5, 20, 100):
            eligible = np.flatnonzero(extra <= limit)
            best = max(eligible, key=lambda i: (hits[i], -extra[i], weak[i], triples[i]))
            summary[str(limit)] = operating_point(best)
        result[n] = dict(summary=summary, counts=x.tolist(),
                         wire={k: v.tolist() for k, v in wires[n].items()})
    result = dict(rows=result, panels=dev, grid=grid.tolist(),
                  models={k: v['digest'] for k, v in models.items()},
                  code=sha(Path(__file__).read_bytes()))
    print('peak RSS (KiB)', resource.getrusage(resource.RUSAGE_SELF).ru_maxrss, flush=True)
    return result


if __name__ == '__main__':
    home = Path(sys.argv[4])
    write(home / sys.argv[5], assess(sys.argv[1:4], home, sys.argv[6:]))
