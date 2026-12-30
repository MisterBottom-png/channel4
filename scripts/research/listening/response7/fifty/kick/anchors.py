"""Training-only feasibility check for distant, same-clip timbre evidence.

No updates to the learned payload, detector, cuts or development calibration.
Run the shuffled-clip control only if both low-confidence groups have at least
ten eligible cases and at least 10% coverage. No external audio is used.
"""
from pathlib import Path
import gc
import sys
import numpy as np

from fit import acoustics, auc, log
from lab50 import panel, fit, predict, sha, write, read, LOCK, cuts


def nearest_bass(b):
    ans = np.zeros(b.n, bool)
    for (lo, hi), row in zip(b.bounds, b.rows, strict=True):
        nearest = np.full(hi-lo, .0500001)
        for act in row.get('actors', []):
            gap = np.abs(b.times[lo:hi]-act['time'])
            better = gap < nearest
            nearest[better] = gap[better]
            ans[lo:hi][better] = act.get('family') == 'bass' or (not act.get('family') and act['kind'] == 5)
    return ans


def local_max(b):
    p = b.p[:, 0]
    quality = p + .2*np.minimum(1, np.maximum(b.x[:, 0], .54*b.x[:, 6].astype('f8')))
    chosen = np.zeros(b.n, bool)
    for lo, hi in b.bounds:
        last = -1
        for i in np.flatnonzero(p[lo:hi] >= cuts[0]) + lo:
            if last >= 0 and b.times[i]-b.times[last] < .070:
                if quality[i] <= quality[last]:
                    continue
                chosen[last] = False
            last = i
            chosen[i] = True
    return chosen


def shape(b, ii):
    # Three fixed, equally weighted feature banks. The low-pitch features use
    # attack through 123 ms, transitions within that segment and decay contrast.
    pitch = b.low[ii][:, np.r_[8:32, 45:55, 60:64]]
    raw = b.x[ii, :18]
    edges = b.z[ii, 24:56]
    return np.hstack([v/np.sqrt(v.shape[1]) for v in (pitch, raw, edges)]).astype('f4')


def gather(b, net):
    assert b.training
    keep = local_max(b)
    idx = np.flatnonzero(keep)
    x = acoustics(b, idx, net['columns'])
    tail = np.zeros(b.n, bool)
    tail[idx] = predict(net, x, b.p[idx, 0]) <= 0
    true = b.d[:, 0] <= .0500001
    errors = (~true) & nearest_bass(b)
    query = tail & (true | errors)
    # Negative anchors require a low-band rise, substantial low-band energy
    # and >50% line concentration at +69 ms, in addition to the low score.
    k = keep & (b.p[:, 0] >= .9)
    v = (b.p[:, 0] <= .1) & (b.x[:, 4]**2+b.x[:, 10]**2 >= .25)
    v &= (b.low[:, 40] > 0) & (b.low[:, 19] > 0)
    # The entire descriptor support is shorter than 350 ms. Other peaks from
    # the same immediate transient cannot serve as acoustic references.
    support = np.zeros((2, 4), dtype=int)
    examples = []
    for (lo, hi), row in zip(b.bounds, b.rows, strict=True):
        for i in np.flatnonzero(query[lo:hi])+lo:
            other = np.abs(b.times[lo:hi]-b.times[i]) >= .35
            kp = np.flatnonzero(other & k[lo:hi])+lo
            bp = np.flatnonzero(other & v[lo:hi])+lo
            needs = int(len(kp) > 0) + 2*int(len(bp) > 0)
            support[int(true[i]), needs] += 1
            if needs == 3:
                examples.append((row['seed'], bool(true[i]), shape(b, [i])[0], shape(b, kp), shape(b, bp)))
    anchors = [int(k.sum()), int((k & true).sum()), int(v.sum()),
               int((v & errors).sum()), int((v & true).sum())]
    return support, anchors, examples


def contrast(query, kick, pitched):
    def nearest(bank):
        return float(np.mean((bank-query)**2, axis=1).min())
    a = nearest(kick)
    b = nearest(pitched)
    return (b-a)/(b+a+1e-8)


def compare(blocks):
    # Circularly permute the eligible contexts inside each training panel.
    # Require a different seed, including across matched add-train renders.
    rows = []
    for cohort in blocks:
        n = len(cohort)
        if n < 2:
            continue
        for i, (seed, true, x, k, b) in enumerate(cohort):
            for d in range(n):
                other, _, _, uk, ub = cohort[(i+n//2+d) % n]
                if other != seed:
                    rows.append([true, contrast(x, k, b), contrast(x, uk, ub)])
                    break
    a = np.array(rows)
    real = a[:, 0].astype(bool)
    result = {}
    for key, z in [('same', a[:, 1]), ('other', a[:, 2])]:
        result[key] = dict(real=int(real.sum()), errors=int((~real).sum()),
                           auc=auc(z[real], z[~real]),
                           below=int((z[~real] < z[real].min()).sum()),
                           trueMedian=float(np.median(z[real])),
                           wrongMedian=float(np.median(z[~real])))
    return result


def main(paths, folder):
    net = read(folder/'kick50-source.json')
    assert net['digest'] == '21c80b5579b08d272dbea1199e5f7af9b6ad76f1dbe201008bd2f97d63e9bb19'
    total = np.zeros((2, 4), dtype=int)
    counts = np.zeros(5, dtype=int)
    stats = {}
    blocks = []
    for key in fit:
        b = panel(*paths, key)
        support, anchors, examples = gather(b, net)
        stats[key] = dict(source=b.digest, support=support.tolist(), anchors=anchors)
        blocks.append(examples)
        total += support
        counts += anchors
        del b
        gc.collect()
        log(key, support.tolist())
    eligible = bool((total[:, 3] >= np.maximum(10, .1*total.sum(axis=1))).all())
    comparison = compare(blocks) if eligible else None
    log('training coverage', total.tolist(), counts.tolist(), 'compare', comparison)
    write(folder/'kick50-anchors.json', dict(model=net['digest'], baseline=LOCK, panels=stats,
          code=sha(Path(__file__).read_bytes()), rows=['nearest bass error', 'genuine proximity'],
          supportKeys=['neither', 'kick', 'pitched', 'both'], support=total.tolist(),
          anchorKeys=['kick', 'kickReal', 'pitched', 'pitchedBassWrong', 'pitchedReal'],
          anchors=counts.tolist(), eligible=eligible, comparison=comparison))


if __name__ == '__main__':
    main(tuple(map(Path, sys.argv[1:4])), Path(sys.argv[4]))
