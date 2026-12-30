"""Development diagnostics only. No fitted policy or stored calibration.

Rank existing proposals, then measure the actual decoder at fixed candidate
budgets. The per-class comparison holds every prior detection in place.
"""
from pathlib import Path
import sys
import resource
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from lab50 import dev, panel, features, predict, sha, read, write, cuts, LOCK
from measure6 import Score, cuts3, HIT, CALL, NEG, OVER, ALL, ABSENT, CLEAN
from protect6 import spacing

TARGET = 2
CUT = cuts[TARGET]
ODDS = np.log(CUT / (1. - CUT))
BUDGETS = [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128, 256, 512]
GATE = .25


def nearest(b):
    out = np.full(b.n, np.inf)
    for row, (a, e) in zip(b.rows, b.bounds, strict=True):
        for kind, t in row['truth']:
            if kind == TARGET:
                out[a:e] = np.minimum(out[a:e], np.abs(b.times[a:e] - t))
    return out


def narrow(s):
    # Identical epsilon check and doubling as in triple/narrow6.py.
    for j, (u, v, a, h, _, mask) in enumerate(s.info):
        times = s.truth[a:h, 0]
        if mask == s.k0:
            times = np.append(times, s.center[j])
        for t in times:
            d = np.abs(s.cands[u:v, 0] - t)
            assert not ((d > .02500004999) & (d < .02500010001)).any()
    s.cands[:, 0] *= 2.
    s.truth[:, 0] *= 2.
    s.center = s.center * 2.
    s.gap *= 2.


def compare_masks(b, values, distance):
    """Matched counterfactual diagnostic, independent of any calibration."""
    assert b.name in ('add-dev', 'kit-dev')
    width = len(b.rows)
    regions = {name: np.full(width, -np.inf) for name in values}
    ringing = []
    for i, (row, (a, e)) in enumerate(zip(b.rows, b.bounds, strict=True)):
        mask = i % 8
        assert row['mask'] == mask and row['seed'] == b.rows[i - mask]['seed']
        t = row['added'][TARGET]['time']
        gap = np.abs(b.times[a:e] - t)
        if mask == 3:
            ringing.append(any(k == TARGET and .052 < t - onset < .445 for k, onset in row['truth']))
        ok = (gap <= .0250001) if mask & 4 else ((gap <= .0500001) & (distance[a:e] > .0500001))
        if ok.any():
            for name in values:
                regions[name][i] = values[name][a:e][ok].max()
    out = {}
    for name, scores in regions.items():
        s = scores.reshape(-1, 8)
        present, absent = s[:, 7], s[:, 3]
        worst = s[:, :4].max(1)
        valid = np.isfinite(present) & np.isfinite(absent)
        def summarize(v):
            return dict(comparable=int(v.sum()), higher=int((present[v] > absent[v]).sum()),
                        higherThanAll=int((present[v] > worst[v]).sum()))
        out[name] = dict(groups=len(s), overall=summarize(valid), ringing=summarize(valid & ringing))
    return out


def collect(root, cache, stage, networks):
    families, labels, logits, digests = [], [], [], {}
    paired = {}
    for key in dev:
        b = panel(root, cache, stage, key)
        assert not b.training
        digests[key] = b.digest
        wide, strict = Score(b, TARGET), Score(b, TARGET)
        narrow(strict)
        l = np.log((b.p[:, TARGET] + 1e-8) / (1. - b.p[:, TARGET] + 1e-8)).clip(-14., 14.)
        blocked = spacing(b.p[:, TARGET], b.times, b.bounds, cuts3(TARGET)[0], wide.gap)
        active = np.zeros(b.n, bool)
        active[wide.keep] = wide.cands[:, 5] >= GATE
        active &= ~blocked & (l >= ODDS - 5.5)
        values = {'T6': l}
        for name, net in networks.items():
            assert net['k'] == TARGET and net['baseline'] == LOCK
            values[name] = predict(net, features(b, net['columns']), b.p[:, TARGET])
        logits.append({name: np.where(active, v, -1e4) for name, v in values.items()})
        distance = nearest(b)
        labels.append(distance[active])
        if key in ('add-dev', 'kit-dev'):
            paired[key] = compare_masks(b, values, distance)
        del wide.b, strict.b
        families.append((wide, strict, l[active], active))
        print(key, int(active.sum()), flush=True)
        del b
    return families, logits, np.concatenate(labels), digests, paired


def evaluate(families, logits, distances, name, rate):
    # A unit upward gain accepts exactly the selected prefix under
    # z + (1 - rate) * logit(p). Already accepted candidates are masked.
    ranks = np.concatenate([v[name][active] + (1. - rate) * l
                            for (_, _, l, active), v in zip(families, logits, strict=True)])
    order = np.argsort(-ranks, kind='stable')
    rank, d = ranks[order], distances[order]
    assert len(rank) > max(BUDGETS)
    operations = [[0.] * 7]
    sizes = []
    for k in BUDGETS:
        # If two candidates tie at a budget boundary, withhold that
        # entire tie. A score-only policy cannot distinguish them.
        n = int(np.searchsorted(-rank, -rank[k], side='left'))
        sizes.append(n)
        if not n:
            operations.append([0.] * 7)
            continue
        threshold = .5 * (rank[n - 1] + rank[n]) - ODDS
        assert rank[n - 1] > rank[n]
        operations.append([threshold, 1., 0., 0., GATE, rate, 0.])
    ops = np.asarray(operations)
    table = np.stack([np.stack([s.score(value[name], ops) for s in family[:2]], axis=1)
                      for family, value in zip(families, logits, strict=True)], axis=2)
    assert (table[:, :, :, CALL] >= table[:1, :, :, CALL]).all()
    assert (table[:, :, :, HIT] >= table[:1, :, :, HIT]).all()
    assert (table[:, 0, :, CALL] == table[:, 1, :, CALL]).all()
    total = table.sum(axis=2)
    change = total - total[0]
    assert np.all(change[1:, 0, CALL] <= sizes)
    ranked = {}
    for ms in (25, 50):
        near = d <= ms / 1000 + 1e-7
        ranked[str(ms)] = dict(positive=int(near.sum()), firstNegative=int(np.flatnonzero(~near)[0]) + 1,
                               atBudget=[int(near[:k].sum()) for k in sizes])
    fields = ['calls', 'matched', 'concurrent', 'full', 'clean', 'omissions', 'activeExtra', 'emptyExtra']
    summary = np.stack([total[:, :, j] for j in (CALL, HIT, OVER, ALL, CLEAN, ABSENT)] +
                       [total[:, :, CALL] - total[:, :, HIT] - total[:, :, NEG], total[:, :, NEG]], axis=2)
    print(name, rate, 'first out of window at 25/50 ms',
          ranked['25']['firstNegative'], ranked['50']['firstNegative'],
          'deltas for top 16, 64, 256', (summary[[5, 9, 12]] - summary[0]).tolist(), flush=True)
    return dict(name=name, rate=rate, reachable=len(d), ranking=ranked, sizes=sizes,
                fields=fields, counts=summary.tolist(), panelTable=table.tolist())


def main(root, cache, stage, models, out, names):
    assert names and len(names) == len(set(names))
    networks = {name: read(models / (name + '.json')) for name in names}
    families, logits, distances, digests, paired = collect(root, cache, stage, networks)
    tests = [evaluate(families, logits, distances, 'T6', 1.)]
    for name in names:
        for rate in (1., .5):
            tests.append(evaluate(families, logits, distances, name, rate))
    refs = np.asarray(tests[0]['panelTable'])[0]
    assert all(np.array_equal(refs, np.asarray(t['panelTable'])[0]) for t in tests)
    write(out, dict(baseline=LOCK, code=sha(Path(__file__).read_bytes()), panels=digests,
                    digests={k: net['digest'] for k, net in networks.items()},
                    times=[50, 25], budgets=[0, *BUDGETS], gate=GATE, tests=tests, paired=paired))
    print('T6 counts', tests[0]['counts'][0], 'RSS KiB',
          resource.getrusage(resource.RUSAGE_SELF).ru_maxrss, flush=True)


if __name__ == '__main__':
    main(*map(Path, sys.argv[1:6]), sys.argv[6:])
