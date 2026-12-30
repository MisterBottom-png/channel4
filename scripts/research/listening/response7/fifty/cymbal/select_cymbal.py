"""Select acoustic columns on training mixtures, with no detector scores."""
from pathlib import Path
from types import SimpleNamespace
import resource
import sys
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from lab50 import fit, panel, features, sha, write, LOCK

# Omit all current and neighboring detector logits/probabilities. 379
# (relative energy) is acoustic. The second feature bank is made in fit.
ACOUSTIC = list(range(361)) + list(range(379, 993))
SUBSET = ['first-train', 'room-train', 'density-train', 'wire-train', 'add-train']


def sample(b, idx):
    sub = SimpleNamespace(n=len(idx), **{name: getattr(b, name)[idx] for name in
                                        ('x', 'z', 'low', 'colour', 'patch', 'p')})
    return features(sub, ACOUSTIC).astype('f8')


def add(statistics, name, x, y=None):
    if y is None:
        # A matched difference is oriented absent -> present. Reversing
        # both sign and label would leave this second moment unchanged.
        z = np.column_stack((x, np.ones(len(x))))
    else:
        z = np.column_stack((x, y))
        z -= z.mean(axis=0)
    if name not in statistics:
        statistics[name] = [np.zeros((z.shape[1],) * 2), 0]
    statistics[name][0] += (z.T @ z) / len(z)
    statistics[name][1] += 1


def observe(stats, b, rng):
    assert b.training and b.name in fit
    hit = b.one[:, 2]
    blank = b.d[:, 2] > .0500001
    other = b.y[:, :2].any(axis=1)
    sizes = {}
    for kind, a, d in [('attacks', hit, blank),
                       ('overlap', hit & other, blank & other),
                       ('decay', hit, blank & b.ring[:, 2])]:
        n = min(1500, int(a.sum()), int(d.sum()))
        sizes[kind] = n
        if n < 48:
            continue
        idx = np.concatenate([rng.choice(np.flatnonzero(m), n, replace=False) for m in (a, d)])
        add(stats, kind, sample(b, idx), np.where(hit[idx], 1., -1.))
    if b.name == 'add-train':
        a, d, _, m = b.pairs[b.pairs[:, 2] == 2].T
        safe = b.d[a, 2] > .0500001
        delta = sample(b, d[safe]) - sample(b, a[safe])
        full = m[safe] == 3
        add(stats, 'paired', delta)
        add(stats, 'triple', delta[full])
        sizes.update(paired=len(delta), triple=int(full.sum()))
    return dict(digest=b.digest, counts=sizes)


def choose(stats):
    # Partial out every column already picked, separately in each
    # listening condition. The ridge damps tiny-variance dimensions.
    weights = dict(attacks=1., overlap=1., decay=.75, paired=.5, triple=.35)
    assert stats.keys() == weights.keys()
    views = []
    for name, (m, n) in stats.items():
        m /= n
        m += np.diag(.06 * np.maximum(.01, m.diagonal()))
        views.append((m, weights[name]))
    picked = []
    for _ in range(96):
        gain = sum(w * m[-1, :-1]**2 / np.maximum(m.diagonal()[:-1], 1e-12)
                   for m, w in views)
        gain[picked] = -np.inf
        i = int(gain.argmax())
        assert np.isfinite(gain[i]) and gain[i] > 0
        picked.append(i)
        for m, _ in views:
            v = m[:, i].copy()
            m -= np.outer(v, v / v[i])
    return [ACOUSTIC[i] for i in picked]


def main(root, cache, stage, destination):
    assert all(k in fit for k in SUBSET)
    stats, panels = {}, {}
    rng = np.random.default_rng(591742)
    for name in SUBSET:
        b = panel(root, cache, stage, name)
        panels[name] = observe(stats, b, rng)
        del b
        print(name, panels[name]['counts'], 'RSS KiB', resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
              flush=True)
    cols = choose(stats)
    print(cols, flush=True)
    write(destination, dict(columns=cols, sources=panels, baseline=LOCK, numpy=np.__version__,
                            code=sha(Path(__file__).read_bytes())))


if __name__ == '__main__':
    main(*map(Path, sys.argv[1:]))
