"""Screen the fourteen training panels on the frozen T6 clock."""
from pathlib import Path
from types import SimpleNamespace
import gc
import resource
import sys
import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from lab50 import fit, panel, features, cuts, sha

# Preserve matched backgrounds when partitioning. The same seed also groups
# exchange/repeat twins and room examples reused in those two panels.
def partition(seed):
    draw = int(sha(('snare-tail-v1/' + str(seed)).encode())[:8], 16) % 10
    return 0 if draw < 4 else 1 if draw < 8 else 2


def columns():
    # T6 probabilities and directional support from other proposals, plus
    # independent attack, noise, prior activity, renewal and decay evidence.
    context = list(range(361, 380))
    onset = [6 * i + j for i in range(6) for j in (0, 4, 5)]
    onset += list(range(36, 41)) + [131, 132]
    shape = [307 + 6 * t + j for t in (0, 1, 2, 3, 6) for j in range(1, 6)]
    texture = [171 + v for v in (5, 6, 7, 9, 10, 11, 13, 14, 15, 20, 21, 22, 23, 24, 25, 26)]
    band = [385 + 16 * k + j for k in range(1, 6) for j in (0, 1, 6, 7, 10, 13, 14)]
    change = [617 + 8 * k + j for k in range(1, 7) for j in (0, 2, 4, 6, 7)]
    result = context + onset + shape + texture + band + change
    assert len(set(result)) == len(result) == 150
    return result


def clear(b):
    # Inclusive fourteen-frame radius, separately for every clip. All
    # screened proposals remain in the false-rival pool, however quiet.
    protected = b.p[:, 1] >= cuts[1] - .010001
    clock = b.frames.astype('i8')
    for lo, hi in b.bounds:
        if lo:
            clock[lo:hi] += clock[lo - 1] + 10000
    assert (np.diff(clock) > 0).all()
    tally = np.r_[0, np.cumsum(protected)]
    eligible = tally[np.searchsorted(clock, clock + 15)] == tally[np.searchsorted(clock, clock - 14)]
    return protected, eligible


dtype = [('part', 'i1'), ('source', 'i1'), ('clip', 'i4'), ('event', 'i4'),
         ('weak', '?'), ('solo', '?'), ('delayed', '?'), ('soft', '?'),
         ('uncertain', '?'), ('removed', '?'), ('prior', 'f4')]


def label(b, clip0, event0):
    assert b.training and b.name in fit
    protected, eligible = clear(b)
    tags = np.zeros(b.n, dtype=dtype)
    tags['source'] = fit.index(b.name)
    tags['event'] = -1
    tags['uncertain'] = b.d[:, 1] <= .0500001
    p = b.p[:, 1]
    tags['prior'] = np.log((p + 1e-8) / (1 - p + 1e-8)).clip(-14, 14)
    levels = []
    weak_refs = 0
    for k, (row, (a, z)) in enumerate(zip(b.rows, b.bounds, strict=True)):
        tags['part'][a:z] = partition(row['seed'])
        tags['clip'][a:z] = k + clip0
        actors = row.get('actors', [])
        weak = {o['time'] for o in actors if o['kind'] == 1 and o.get('weak')}
        direct = {o['time'] for o in actors if o['kind'] == 1 and o.get('role') == 'direct'}
        if b.name == 'stress-train':
            levels.extend(float(o['level']) for o in actors if o['kind'] == 1 and o.get('weak'))
        tt = b.times[a:z]
        truth = row['truth']
        nearest = np.full(len(tt), np.inf)
        for instrument, t in truth:
            if instrument != 1:
                continue
            event0 += 1
            weak_refs += int(t in weak)
            d = np.abs(tt - t)
            # Screen out events that already have a plausible T6 match.
            if (protected[a:z] & (d <= .0500001)).any():
                continue
            within = (d <= .0250001) & (d < nearest)
            if not within.any():
                continue
            nearest[within] = d[within]
            ix = a + np.flatnonzero(within)
            tags['event'][ix] = event0
            tags['weak'][ix] = t in weak
            tags['solo'][ix] = all(j == 1 or abs(q - t) > .0500001 for j, q in truth)
            tags['delayed'][ix] = any(.050 < t - q < .26 for _, q in truth)
            tags['soft'][ix] = row.get('intervention') == 'soft' and t in direct
        # Hard negative labels on real removals. Never mark a control
        # candidate within 50 ms of any legitimate background snare.
        omit = []
        if b.name == 'add-train' and not (row['mask'] & 2):
            omit.append(row['added'][1]['time'])
        if row.get('take') is False and row.get('target') == 1:
            struck = b.rows[k + 1]
            assert struck['take'] and struck['seed'] == row['seed']
            omit.extend(t for j, t in struck['truth'] if j == 1)
        if b.name == 'wire-train' and row['intervention'] == 'absent':
            struck = b.rows[k + 1]
            assert struck['intervention'] == 'soft' and struck['digest'] == row['digest']
            omit.extend(o['time'] for o in struck['actors'] if o.get('role') == 'direct')
        for t in omit:
            tags['removed'][a:z] |= (np.abs(tt - t) <= .0500001) & ~tags['uncertain'][a:z]
    valid = tags['event'] >= 0
    tags['uncertain'] &= ~valid
    assert not np.any(tags['removed'] & valid)
    assert np.all(b.d[valid, 1] <= .0250001)
    assert np.all(~protected[eligible])
    return tags, eligible, event0, weak_refs, levels


def copy_features(b, keep, dest):
    cols = columns()
    offset = 0
    for a in range(0, b.n, 4096):
        hi = min(b.n, a + 4096)
        u = SimpleNamespace(n=hi - a)
        for key in ('x', 'p', 'z', 'colour', 'low', 'patch'):
            setattr(u, key, getattr(b, key)[a:hi])
        selected = features(u, cols)[keep[a:hi]]
        dest[offset:offset + len(selected)] = selected
        offset += len(selected)
    assert offset == keep.sum()


def assemble(paths):
    # Largest first to minimize the overlap between mapped and retained data.
    order = ['stress', 'add', 'exchange', 'repeat', 'wire', 'room', 'contrast',
             'density', 'strings', 'silent', 'tough', 'wide', 'first', 'broad']
    keys = [v + '-train' for v in order]
    assert len(keys) == len(fit) == 14 and set(keys) == set(fit)
    x = np.empty((1_030_000, len(columns())), 'f4')
    t = np.empty(len(x), dtype=dtype)
    at = clips = events = 0
    logs = {}
    for name in keys:
        b = panel(*paths, name)
        tags, use, events, weak_refs, levels = label(b, clips, events)
        clips += len(b.rows)
        end = at + int(use.sum())
        assert end <= len(x)
        copy_features(b, use, x[at:end])
        t[at:end] = tags[use]
        log = dict(digests=b.digest, original=b.n, kept=end - at,
                   weakRefs=weak_refs, matchedRivals=int(t['removed'][at:end].sum()),
                   splitCounts=np.bincount(t['part'][at:end], minlength=3).tolist())
        if levels:
            log['weakLevel'] = [min(levels), float(np.median(levels)), max(levels)]
        logs[name] = log
        print(name, end - at, weak_refs, log['matchedRivals'],
              resource.getrusage(resource.RUSAGE_SELF).ru_maxrss, flush=True)
        at = end
        del b, tags, use
        gc.collect()
    return x[:at], t[:at], logs
