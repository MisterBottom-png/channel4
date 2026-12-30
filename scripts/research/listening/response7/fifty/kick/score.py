"""Rank frozen accepted proposals and probe a few fixed, down-only decisions.
Read only the development folds and the declared sealed acoustic heads.
"""
from pathlib import Path
import sys
import gc
import numpy as np
from scipy.special import expit

from fit import HERE, ARMS, PREFIX, auc, log, acoustics
from lab50 import panel, dev, predict, sha, write, read, LOCK
from measure6 import Score, cuts3, HIT, CALL, NEG, ALL, OVER, CLEAN, ABSENT, BASS

# Fixed diagnostics.  None of these constants enters a trained head.
OPS = np.array([[0.] * 7] + [[0., 0., cut, strength, 0., 0., 0.]
                             for strength in [.5, 1.]
                             for cut in [-2., -1., 0., 1.]])
CUTS = cuts3(0)


def winners(s, cut, expected, posterior=None):
    # Reconstruct the frozen accepted proposal IDs. Use the same chronological
    # replacement and Fenwick tie conventions as measure6, checking its counts.
    keep = []
    matched = []
    references = set()
    empty = set()
    posterior = s.cands[:, 1] if posterior is None else posterior
    active = np.flatnonzero(posterior >= cut)
    span = np.searchsorted(active, s.info[:, :2])
    for (lo, hi, a, end, no, _), (start_idx, end_idx) in zip(s.info, span):
        if start_idx == end_idx:
            continue
        chosen = []
        for i in active[start_idx:end_idx]:
            tt, _, _, extra = s.cands[i, :4]
            if not chosen or tt - s.cands[chosen[-1], 0] >= s.gap:
                chosen.append(i)
            elif posterior[i] + extra > posterior[chosen[-1]] + s.cands[chosen[-1], 3]:
                chosen[-1] = i
        n = len(chosen)
        if not n:
            continue
        keep.extend(chosen)
        if no:
            empty.update(chosen)
            continue
        if a == end:
            continue
        # Lexicographic (count, negative total error), strict improvements.
        tree = [(0, 0., ())] * (n+1)
        def best(q):
            state = tree[0]
            while q:
                if tree[q][:2] > state[:2]:
                    state = tree[q]
                q -= q & -q
            return state
        times = s.cands[chosen, 0]
        for ref, x in enumerate(s.truth[a:end, 0], start=a):
            start = int(np.searchsorted(times, x-.0500001))
            stop = int(np.searchsorted(times, x+.0500001, side='right'))
            for j in range(stop-1, start-1, -1):
                count, cost, links = best(j)
                state = (count+1, cost-abs(x-times[j]), links+((chosen[j], ref),))
                q = j+1
                while q <= n:
                    if state[:2] > tree[q][:2]:
                        tree[q] = state
                    q += q & -q
        for proposal, ref in best(n)[2]:
            matched.append(proposal)
            references.add(ref)
    keep = np.asarray(keep, dtype='i8')
    success = np.isin(keep, matched)
    wrong = (~success) & (s.cands[keep, 6] > 0)
    assert len(keep) == expected[CALL] and success.sum() == expected[HIT]
    assert wrong.sum() == expected[BASS]
    assert len(empty) == expected[NEG] and len(references) == len(matched)
    return keep, success, wrong, (references, set(keep[~success]), empty)


def audit(s, z, observations, base):
    # A net score gain can mask missing references or fresh false calls.
    # Track identities at the nominal cutoff, independently of aggregate checks.
    truth, fp, no = base
    trials = [[0] * 6]
    for j, op in enumerate(OPS[1:], start=1):
        change = np.clip(op[3]*(z[s.keep]-op[2]), -5.5, 0)
        posterior = np.where(change == 0, s.cands[:, 1], expit(s.cands[:, 2]+change))
        newtruth, newfp, newno = winners(s, CUTS[1], observations[j], posterior)[3]
        trials.append([len(truth-newtruth), len(newtruth-truth),
                       len(newfp-fp), len(fp-newfp), len(newno-no), len(no-newno)])
    return np.asarray(trials)


def coincidences(b):
    bass = np.zeros(b.n, bool)
    for (lo, hi), row in zip(b.bounds, b.rows, strict=True):
        for a in row.get('actors', []):
            if a.get('family') == 'bass' or (not a.get('family') and a['kind'] == 5):
                bass[lo:hi] |= np.abs(b.times[lo:hi]-a['time']) <= .0500001
    return bass


def narrow(s):
    # The unchanged kernel has an absolute epsilon. Check explicitly that
    # doubling times and gaps introduces no relevant boundary differences.
    for j, (lo, hi, a, e, _, mask) in enumerate(s.info):
        if lo == hi:
            continue
        times = s.truth[a:e, 0]
        if mask == s.k0:
            times = np.r_[times, s.center[j]]
        for x in times:
            d = np.abs(s.cands[lo:hi, 0]-x)
            assert not ((d > .02500004999) & (d < .02500010001)).any()
    s.cands[:, 0] *= 2
    s.truth[:, 0] *= 2
    s.center = s.center*2
    s.gap *= 2


def compare(z, yes, bass_wrong, with_bass, global_floor):
    y = z[yes]
    b = z[bass_wrong]
    return dict(real=int(yes.sum()), near=int((yes & with_bass).sum()),
                wrong=int(bass_wrong.sum()), auc=auc(y, b), coincident=auc(z[yes & with_bass], b),
                minReal=float(y.min()), minAcrossAll=float(global_floor),
                belowStress=int((b < y.min()).sum()), belowAll=int((b < global_floor).sum()))


def summary(table):
    # table axes [panel, tolerance, cutoff, operation, metric]
    delta = table-table[:, :, :, :1, :]
    guards = (delta[..., [HIT, OVER, ALL, CLEAN]] >= 0).all(-1)
    guards &= (delta[..., [NEG, ABSENT]] <= 0).all(-1)
    guards &= (delta[..., CALL]-delta[..., NEG]-delta[..., HIT]) <= 0
    exact = guards[:, :, 1, :].all(axis=(0, 1))
    protected = guards.all(axis=(0, 1, 2))
    changes = delta[:, :, 1].sum(axis=0)
    return dict(nominal=np.flatnonzero(exact).tolist(),
                protected=np.flatnonzero(protected).tolist(),
                stressBass=table[dev.index('stress-dev'), 0, 1, :, BASS].tolist(),
                netHit=changes[..., HIT].tolist(),
                netFP=(changes[..., CALL]-changes[..., HIT]).tolist())


def evaluate(paths, folder, report):
    nets = {arm: read(folder/(PREFIX+arm+'.json')) for arm in ARMS}
    assert all(n['columns'] == nets[ARMS[0]]['columns'] for n in nets.values())
    cols = nets[ARMS[0]]['columns']
    tables = {arm: [] for arm in ARMS}
    checks = {arm: [] for arm in ARMS}
    floors = {}
    stress = {}
    inputs = {}
    for key in dev:
        b = panel(*paths, key)
        assert not b.training
        inputs[key] = b.digest
        s = Score(b, 0)
        x = acoustics(b, s.keep, cols)
        predictions = {}
        for arm, net in nets.items():
            z = np.zeros(b.n)
            z[s.keep] = predict(net, x, b.p[s.keep, 0])
            predictions[arm] = z
        ref = s.score(np.zeros(b.n), OPS[:1])[0]
        ids, yes, wrong, identity = winners(s, CUTS[1], ref)
        good = coincidences(b)[s.keep[ids]]
        prior = s.cands[ids, 2]
        channels = {'T6': prior}
        for arm, z in predictions.items():
            acoustic = z[s.keep[ids]]
            channels[arm] = acoustic
            channels[arm+'+T6'] = acoustic+prior
            channels[arm+'+2T6'] = acoustic+2*prior
            tables[arm].append([])
            checks[arm].append([])
        for name, vector in channels.items():
            if yes.any():
                floors[name] = min(floors.get(name, np.inf), vector[yes].min())
            if key == 'stress-dev':
                stress[name] = (vector, yes, wrong, good)
        for ms in (50, 25):
            if ms == 25:
                narrow(s)
                identity = winners(s, CUTS[1], s.score(np.zeros(b.n), OPS[:1])[0])[3]
            for arm, z in predictions.items():
                observations = np.stack([s.score(z, OPS, cut) for cut in CUTS])
                if ms == 50:
                    assert np.array_equal(observations[1, 0], ref)
                tables[arm][-1].append(observations)
                checks[arm][-1].append(audit(s, z, observations[1], identity))
        log(key, ref.tolist())
        del b, s, x, predictions, z, channels
        gc.collect()
    ranks = {k: compare(*row, floors[k]) for k, row in stress.items()}
    for k, row in ranks.items():
        log(k, row)
    info = {}
    for arm in ARMS:
        t = np.asarray(tables[arm])
        info[arm] = summary(t)
        audit_counts = np.asarray(checks[arm]).sum(axis=0)
        exact = (audit_counts[..., [0, 2]] == 0).all(axis=(0, 2))
        info[arm]['identity'] = np.flatnonzero(exact).tolist()
        info[arm]['lost'] = audit_counts[..., 0].tolist()
        info[arm]['introduced'] = audit_counts[..., 2].tolist()
        log(arm, info[arm])
    write(report, dict(baseline=LOCK, code=sha(Path(__file__).read_bytes()), panels=inputs,
                       models={k: v['digest'] for k, v in nets.items()}, ranks=ranks,
                       windows=[50, 25], cuts=CUTS.tolist(), operations=OPS.tolist(),
                       panelOrder=dev, summary=info,
                       auditKeys=['lost', 'gained', 'newFP', 'removedFP', 'newEmptyFP', 'removedEmptyFP'],
                       identities={k: np.asarray(t).tolist() for k, t in checks.items()},
                       tables={k: np.asarray(t).tolist() for k, t in tables.items()}))


if __name__ == '__main__':
    evaluate(tuple(map(Path, sys.argv[1:4])), Path(sys.argv[4]), Path(sys.argv[5]))
