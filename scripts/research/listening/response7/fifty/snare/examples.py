"""Proposal samples and controls from the authorized training panels."""
import gc
import sys
from pathlib import Path
from types import SimpleNamespace

import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from lab50 import panel, fit, features, sha, cuts


def feature_sets():
    # One branch uses no other detector's logits or probabilities at inference.
    # The six quiet bands include the original proposer and the high-band edge.
    onset = [6 * k + j for k in range(6) for j in (0, 4)]
    onset += list(range(37, 41)) + list(range(131, 137))
    bed = [307 + 6 * t + k for t in (0, 1, 3, 4, 6) for k in (1, 2, 3, 4)]
    noise = [171 + v for v in (5, 6, 7, 9, 10, 11, 13, 14, 15, 20, 21, 22, 23, 24, 25, 26)]
    # Amplitude, broadband content and frequency-wise flux have different decays.
    bands = [385 + 16 * k + v for k in range(1, 6)
             for v in (0, 1, 2, 3, 4, 6, 7, 9, 10, 11, 12, 13, 14, 15)]
    colour = [617 + 8 * k + j for k in range(8) for j in (0, 1, 2, 4, 5, 6, 7)]
    edge = [889 + 13 * 3 + j for j in range(2, 10)]
    raw = onset + bed + noise + bands + colour + edge
    # Probe higher spectral detail vs aggregate bands at identical INT8 size.
    detail = [681 + 104 * k + 13 * t + j for k in range(3)
              for t in (1, 2, 3, 4, 6) for j in range(1, 11)]
    independent = onset + bed + detail
    # Additional contextual variant. Masker posteriors are calculated once on
    # the original recording. Exclude the current snare probability here.
    context = [361 + j for j in (0, 2, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17)]
    mixed = onset + bed + context + [385 + 16 * k + j for k in range(1, 6)
                                   for j in (0, 1, 6, 7, 10, 11, 13, 14)]
    mixed += list(range(617, 681))
    assert len(set(mixed)) == len(mixed) == 160
    for fields in (raw, independent):
        assert len(set(fields)) == len(fields) == 192
        assert not set(fields).intersection(range(361, 380))
    return dict(raw=raw, independent=independent, context=mixed)


def protect(b):
    """Cover existing and near-threshold T6 attacks in both directions."""
    out = b.p[:, 1] >= np.float32(round(cuts[1] - .01, 2))
    for lo, hi in b.bounds:
        t = b.times[lo:hi]
        strong = t[out[lo:hi]]
        if len(strong):
            nearest = strong.searchsorted(t)
            pad = np.r_[-np.inf, strong, np.inf]
            out[lo:hi] = (t - pad[nearest] < .040) | (pad[nearest + 1] - t < .040)
    return out


def masks(b):
    """Add/remove comparisons in matched renders. No synthetic proposals."""
    assert b.training
    pairs = []

    def peak(i, t, positive):
        lo, hi = b.bounds[i]
        delta = np.abs(b.times[lo:hi] - t)
        if positive:
            eligible = delta < .023
        else:
            eligible = (delta <= .0500001) & (b.d[lo:hi, 1] > .0500001)
        ids = np.flatnonzero(eligible) + lo
        if len(ids):
            return ids[b.p[ids, 1].argmax()]
        return None

    def compare(i, j, t, weight):
        a = peak(i, t, False)
        z = peak(j, t, True)
        if a is not None and z is not None:
            assert b.d[a, 1] > .0500001 and b.y[z, 1]
            pairs.append((a, z, weight))

    if b.name == 'add-train':
        for i in range(0, len(b.rows), 8):
            t = b.rows[i]['added'][1]['time']
            for m in (0, 1, 4, 5):
                assert b.rows[i + m]['mask'] == m and b.rows[i + m + 2]['mask'] == m + 2
                compare(i + m, i + m + 2, t, 2.0 if m == 5 else 1.)
    if b.name == 'wire-train':
        for i in range(0, len(b.rows), 3):
            absent, soft, scaled = b.rows[i:i + 3]
            assert [x['intervention'] for x in (absent, soft, scaled)] == ['absent', 'soft', 'scaled']
            assert all(absent[k] == soft[k] == scaled[k] for k in ('seed', 'digest', 'source', 'condition'))
            n = len(absent['actors'])
            assert soft['actors'][:n] == absent['actors'] and soft['actors'] == scaled['actors']
            for a in soft['actors'][n:]:
                assert a['kind'] == 1 and a['weak'] and a['role'] == 'direct'
                t = a['time']
                close = {k for k, at in absent['truth'] if abs(at - t) <= .0500001}
                hard = 0 in close and (2 in close or absent['source'] in ('dirty', 'dirtiest')
                                       or absent['condition'] == 'wash')
                compare(i, i + 1, t, 2.25 if hard else 1.3)
                compare(i, i + 2, t, .55)
    if b.name in ('contrast-train', 'exchange-train', 'repeat-train'):
        for i, blank in enumerate(b.rows):
            if blank.get('take') is not False or blank['target'] != 1:
                continue
            present = b.rows[i + 1]
            assert present['take'] and present['target'] == 1
            assert present['seed'] == blank['seed']
            assert present['actors'][:len(blank['actors'])] == blank['actors']
            for k, t in present['truth']:
                if k == 1:
                    compare(i, i + 1, t, 1.1 if b.name == 'contrast-train' else .75)
    return np.asarray(pairs, dtype='f8').reshape(-1, 3)


def strata(b, n, seed):
    """Preserve the nearest attack and matched rows, mine high T6 negatives."""
    d = b.d[:, 1]
    y = b.y[:, 1]
    p = b.p[:, 1]
    one = b.one[:, 1]
    weak = b.weak[:, 1]
    ring = b.ring[:, 1]
    masked = (b.d[:, 0] < .036) | (b.d[:, 2] < .036)
    triple = (b.d[:, 0] < .036) & (b.d[:, 2] < .036)
    unresolved = ~protect(b)
    pairs = masks(b)
    mandatory = one.copy()
    mandatory[pairs[:, :2].astype(int).ravel()] = True
    # Use weighted sampling without replacement for the remaining rows.
    # Every proposal has a nonzero chance, including low scored noise.
    importance = .18 + .9 * y + .55 * masked + 1.9 * (p > .06) + .42 * ring
    importance *= .65 + .35 * unresolved
    priority = -np.random.default_rng(seed).exponential(size=b.n) / importance
    n = min(b.n, max(n, int(mandatory.sum())))
    priority[mandatory] = 1.
    chosen = np.sort(np.argpartition(priority, b.n - n)[b.n - n:])
    if len(pairs):
        indices = pairs[:, :2].astype(int)
        pairs[:, :2] = np.searchsorted(chosen, indices)
        assert np.array_equal(chosen[pairs[:, :2].astype(int)], indices)
    # Quiet true contacts receive higher weight, including those also masked.
    # Ambiguous near-misses cannot be treated as clean counterexamples.
    weight = (.64 + .36 * unresolved) * np.where(y, 1.6, 1.)
    weight *= np.where(one, 1.42, 1.)
    weight *= np.where(weak & y, 1.30, 1.)
    weight *= np.where(masked & y, 1.20, 1.)
    weight *= np.where(triple & y, 1.15, 1.)
    weight *= np.where((d >= .023) & (d <= .0500001), .16, 1.)
    weight *= np.where((d > .0500001) & ring, 1.25, 1.)
    weight *= np.where(b.nodrum, 1.30, 1.)
    weight *= np.where((d > .0500001) & (p > .16), 1.48, 1.)
    weight *= (.55 + .45 * b.levels)
    # A previous snare is possible even with a new strike. Train the decay
    # label independently of fresh contact, avoiding mutually exclusive labels.
    previous = np.zeros(b.n, bool)
    for (lo, hi), row in zip(b.bounds, b.rows, strict=True):
        for k, t in row['truth']:
            if k == 1:
                delta = b.times[lo:hi] - t
                previous[lo:hi] |= (delta > .052) & (delta < .278)
    prior = np.log((p + 1e-8) / (1 - p + 1e-8)).clip(-14, 14)
    # Frame differences are only for checking training-pair alignment.
    # They never become input columns.
    labels = np.column_stack((y, weight, one, previous, prior, weak, triple,
                              unresolved, d > .0500001, b.nodrum, b.frames))
    return chosen, labels[chosen].astype('f4'), pairs


limits = dict(first=6000, broad=5500, wide=7000, tough=8500, room=16500, silent=7600,
              density=14000, stress=44000, strings=15000, contrast=19500, wire=28000,
              exchange=24500, repeat=23000, add=34000)


def extract(b, ids, columns, out):
    # Keep only selected rows. Map features through the same normalization and
    # column order as every other head. Release each panel before the next.
    for start in range(0, len(ids), 4096):
        ix = ids[start:start + 4096]
        r = SimpleNamespace(n=len(ix))
        for key in ('x', 'p', 'z', 'colour', 'low', 'patch'):
            setattr(r, key, getattr(b, key)[ix])
        out[start:start + len(ix)] = features(r, columns)


def examples(paths, columns):
    blocks, pairs, notes = [], [], {}
    out = np.empty((sum(limits.values()), len(columns)), 'f4')
    offset = 0
    for i, key in enumerate(fit):
        b = panel(*paths, key)
        assert b.training
        ids, labels, matched = strata(b, limits[key.split('-')[0]], 57329 + i)
        end = offset + len(ids)
        assert end <= len(out)
        extract(b, ids, columns, out[offset:end])
        matched[:, :2] += offset
        blocks.append(labels)
        pairs.append(matched)
        notes[key] = dict(digests=b.digest, selected=sha(ids.astype('<i8').tobytes()),
                          n=len(ids), fresh=int(labels[:, 2].sum()), pairs=len(matched))
        print('training', key, len(ids), len(matched), flush=True)
        offset = end
        del b
        gc.collect()
    return out[:offset], np.concatenate(blocks), np.concatenate(pairs), notes
