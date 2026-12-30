"""One-sided bass rejection. Only training data are opened.

Hold out entire training panels for rank checks before full-data refits.
A negative score is evidence for rejection. Never select an operating cut.
"""
from pathlib import Path
from types import SimpleNamespace
import gc
import math
import resource
import sys
import time
import numpy as np
from scipy.stats import rankdata

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from lab50 import panel, fit, features, predict, encode, cuts, sha, LOCK, write

# 12 low/body fields, 4 noise observations, two low spectral bands,
# flux and flux-to-level ratio at four higher bands, 64 motion features.
COLS = (list(range(12)) + list(range(36, 40)) + list(range(385, 417))
        + [385+16*k+j for k in range(2, 6) for j in (12, 14)] + list(range(553, 617)))
assert len(COLS) == len(set(COLS)) == 120
HELD = ('stress-train', 'contrast-train', 'wire-train')
ARMS = ('direct', 'conjunction', 'guard')
START = time.perf_counter()
SEED = 763183
HIDDEN = 64
EPOCHS = 12
BATCH = 2048


def log(*args):
    print(round(time.perf_counter()-START, 2), 's',
          round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024, 1), 'MiB',
          *args, flush=True)


def isolated(b):
    # Same protected occupancy as actions.ts. Separate clips by many ticks.
    tick = b.frames.astype('i8')
    for lo, hi in b.bounds:
        if lo:
            tick[lo:hi] += tick[lo-1]+10000
    assert (np.diff(tick) > 0).all()
    protected = b.p[:, 0] >= cuts[0]-.010001
    g = np.r_[0, np.cumsum(protected)]
    count = g[np.searchsorted(tick, tick+15)] - g[np.searchsorted(tick, tick-14)]
    return protected & (count == 1)


def collect_panel(b, k):
    assert b.training and b.name == fit[k]
    alone = isolated(b)
    true = b.d[:, 0] <= .0500001
    bass = np.zeros(b.n, bool)
    closest = np.zeros(b.n, bool)
    anchor = b.one[:, 0].copy()
    for (lo, hi), row in zip(b.bounds, b.rows, strict=True):
        if lo >= hi:
            continue
        nearest = np.full(hi-lo, .0500001)
        for act in row.get('actors', []):
            gap = np.abs(b.times[lo:hi]-act['time'])
            is_bass = act.get('family') == 'bass' or (not act.get('family') and act['kind'] == 5)
            if is_bass:
                bass[lo:hi] |= gap <= .0500001
                j = int(gap.argmin())
                if gap[j] < .023:
                    anchor[lo+j] = True
            better = gap < nearest
            nearest[better] = gap[better]
            closest[lo:hi][better] = is_bass
    tag = np.where(true, 2+bass.astype('i4'), closest.astype('i4'))
    # Category 0 = other likely mistakes, 1 = nearest bass no kick,
    # 2 = protected kick without bass, 3 = protected kick with bass.
    ii = np.flatnonzero(anchor | (b.p[:, 0] >= .25))
    assert np.isin(np.flatnonzero(alone), ii).all()
    stats = dict(source=b.digest, count=b.n, kept=len(ii),
                 group=np.bincount(tag[ii], minlength=4).tolist(),
                 isolated=np.bincount(tag[alone], minlength=4).tolist())
    # No patch, colour or teacher inputs. Keep unused memory maps untouched.
    compact = SimpleNamespace(n=len(ii), x=b.x[ii], z=b.z[ii], low=b.low[ii],
                              patch=b.patch, colour=b.colour, p=b.p[ii])
    x = features(compact, COLS)
    return (x, tag[ii], bass[ii], alone[ii], b.levels[ii],
            np.full(len(ii), k, 'i4'), b.p[ii, 0].copy()), stats


def collect(paths):
    data = []
    inputs = {}
    assert len(fit) == 14 and all(k in fit for k in HELD)
    for k, key in enumerate(fit):
        b = panel(*paths, key)
        chunk, inputs[key] = collect_panel(b, k)
        data.append(chunk)
        del b, chunk
        gc.collect()
        log(key, inputs[key]['kept'], inputs[key]['isolated'])
    return tuple(np.concatenate(a) for a in zip(*data)), inputs


def ranking(score, tag, mask):
    # Ordinal only. No rejection thresholds, calibration or development data.
    real = score[mask & (tag >= 2)]
    error = score[mask & (tag == 1)]
    both = score[mask & (tag == 3)]
    def auc(pos):
        n = len(pos)
        if not n or not len(error):
            return None
        rank = rankdata(np.r_[pos, error])
        return float((rank[:n].sum()-n*(n+1)/2)/(n*len(error)))
    order = np.searchsorted(np.sort(real), error, side='right')
    return dict(real=len(real), coincident=len(both), errors=len(error),
                auc=auc(real), simultaneousAUC=auc(both),
                # Number of errors outranked by all true isolated proposals,
                # or with at most 1, 5, or 10 genuine proposals below/tied.
                ahead=[int((order <= j).sum()) for j in (0, 1, 5, 10)])


def report(score, data, check):
    _, tag, _, alone, _, source, _ = data
    valid = alone & check
    result = {'pooled': ranking(score, tag, valid)}
    for key in HELD:
        result[key] = ranking(score, tag, valid & (source == fit.index(key)))
    return result


def weight(tag, level, source, alone):
    # Equal mass to each label group, sqrt pooling across panels within a
    # group. The eligible candidates get extra mass without discarding the
    # many more numerous isolated-bass anchors at lower teacher confidence.
    w = level.astype('f8') * (1+2*alone)
    for i in np.unique(source):
        group = source == i
        counts = np.bincount(tag[group], minlength=4)
        w[group] /= np.sqrt(counts[tag[group]])
    for g in range(4):
        ii = tag == g
        assert ii.any()
        w[ii] /= w[ii].sum()
    return (w/w.mean()).astype('f4')


def train(data, train_mask, arm):
    import torch
    from torch import nn
    from torch.nn import functional as F
    x, tag, is_bass, alone, level, source, _ = [a[train_mask] for a in data]
    w = torch.from_numpy(weight(tag, level, source, alone))
    y = torch.from_numpy((tag >= 2).astype('f4'))
    no_bass = torch.from_numpy((~is_bass).astype('f4'))
    paired = arm != 'direct'
    pos = torch.from_numpy(np.flatnonzero(alone & (tag >= 2)))
    neg = torch.from_numpy(np.flatnonzero(alone & (tag == 1)))
    assert len(pos) and len(neg)
    # All arms start with the same two readouts, even when using one.
    torch.manual_seed(SEED)
    gen = torch.Generator().manual_seed(SEED+1)
    first, latent = nn.Linear(len(COLS), HIDDEN), nn.Linear(HIDDEN, 2)
    opt = torch.optim.AdamW([*first.parameters(), *latent.parameters()],
                            lr=.004, weight_decay=.06, foreach=False)
    mu = torch.from_numpy(x.mean(axis=0, dtype='f8').astype('f4'))
    sd = torch.from_numpy(x.std(axis=0, dtype='f8').clip(min=.1).astype('f4'))
    a = torch.from_numpy(x)
    def folded():
        matrix = first.weight/sd
        return matrix, first.bias - matrix @ mu
    def qat(m):
        if epoch < EPOCHS//2:
            return m
        with torch.no_grad():
            unit = (m.abs().amax(1, keepdim=True)/127.).clamp(min=1e-10)
            fixed = torch.round(m/unit).clamp(-127, 127)*unit
        return m+(fixed-m).detach()
    def logits(indices, noise):
        matrix, bias = folded()
        z = torch.tanh(F.linear(a.index_select(0, indices), qat(matrix), bias))
        if noise:
            z = F.dropout(z, .10)
        h = F.linear(z, qat(latent.weight), latent.bias)
        return h[:, 0], h[:, 1]
    def conjunction(u, v):
        # Each latent can independently prevent a strongly negative score.
        return 4*(torch.tanh(u/4)+torch.tanh(v/4))
    losses = []
    for epoch in range(EPOCHS):
        opt.param_groups[0]['lr'] = .004*(1-.88*(epoch/EPOCHS)**2)
        steps = []
        for ii in torch.randperm(len(x)).tensor_split(math.ceil(len(x)/BATCH)):
            u, v = logits(ii, True)
            loss = F.binary_cross_entropy_with_logits(u, y[ii], weight=w[ii])
            if paired:
                loss += .5*F.binary_cross_entropy_with_logits(v, no_bass[ii], weight=w[ii])
            if arm == 'guard' and epoch >= EPOCHS//4:
                # Favor a recoverable subset of mistakes below every true
                # candidate, instead of pushing through ambiguous negatives.
                i = pos[torch.randint(len(pos), (256,), generator=gen)]
                j = neg[torch.randint(len(neg), (64,), generator=gen)]
                z = conjunction(*logits(torch.cat((i, j)), False))
                floor = -.25*torch.logsumexp(-z[:256]/.25, 0)
                proportion = F.logsigmoid((floor-.25-z[256:])/.65)
                loss += .20*(math.log(len(j))-torch.logsumexp(proportion, 0))
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
            steps.append(float(loss.detach()))
        losses.append(float(np.mean(steps)))
    with torch.no_grad():
        matrix, bias = folded()
        layers = [(matrix.numpy().T.copy(), bias.numpy().copy())]
        last = latent.weight.numpy().T.copy()
        intercept = latent.bias.numpy().copy()
        if paired:
            layers += [(last/4, intercept/4), (np.full((2, 1), 4, 'f4'), np.zeros(1, 'f4'))]
        else:
            layers += [(last[:, :1], intercept[:1])]
    net = encode(0, COLS, layers, skip=0.)
    assert net['bytes'] <= 8800
    return net, losses


def main(paths, folder):
    data, inputs = collect(paths)
    x, tag, _, alone, _, source, p = data
    check = np.isin(source, [fit.index(k) for k in HELD])
    results = {'T6': report(p, data, check)}
    log('training family checks', results)
    assert results['T6']['pooled']['errors'] >= 10
    import torch
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.use_deterministic_algorithms(True)
    curves = {}
    for arm in ARMS:
        net, curves[arm] = train(data, ~check, arm)
        score = predict(net, x, p)
        results[arm] = report(score, data, check)
        log('training check', arm, net['bytes'], results[arm])
    # Commit to a prospective training-only screen. Keep a conjunctive head
    # if it fronts at least one error and improves the first or fifth rank
    # against direct, or ties the best strict rank with better coincidence AUC.
    def worth(arm):
        a = results[arm]['pooled']
        b = results['direct']['pooled']
        return a['ahead'][0] > 0 and (
            a['ahead'][0] > b['ahead'][0] or a['ahead'][2] > b['ahead'][2]
            or (a['ahead'][0] == b['ahead'][0] and a['simultaneousAUC'] > b['simultaneousAUC']))
    wanted = [k for k in ARMS[1:] if worth(k)]
    # A direct low-band verifier with isolation-aware weights is itself
    # informative only if several bass mistakes clear every genuine score.
    direct = results['direct']['pooled']
    if direct['ahead'][0] >= max(2, .05*direct['errors']):
        wanted.insert(0, 'direct')
    final = {}
    for arm in wanted:
        net, loss = train(data, np.ones(len(x), bool), arm)
        score = predict(net, x, p)
        final[arm] = dict(digest=net['digest'], bytes=net['bytes'], losses=loss,
                          training=ranking(score, tag, alone))
        write(folder/('bassguard-'+arm+'.json'), net)
        log('training refit', arm, net['digest'], final[arm]['training'])
    report_file = folder/'training.json'
    write(report_file, dict(baseline=LOCK, code=sha(Path(__file__).read_bytes()),
                            api=sha((HERE.parent/'lab50.py').read_bytes()), panels=inputs,
                            internalPanels=HELD, check=results, curves=curves,
                            epoch=EPOCHS, seed=SEED, final=final,
                            torch=str(torch.__version__), numpy=np.__version__))
    log('finished', wanted)


if __name__ == '__main__':
    main(tuple(map(Path, sys.argv[1:4])), Path(sys.argv[4]))
