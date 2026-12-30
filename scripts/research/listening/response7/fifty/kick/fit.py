"""Four matched ablations of an acoustic kick verifier. Training fold only."""
from pathlib import Path
from types import SimpleNamespace
import gc
import platform
import resource
import sys
import time
import numpy as np
from scipy.special import expit
from scipy.stats import rankdata

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from lab50 import panel, fit, encode, predict, sha, write, features, cuts, LOCK

# Raw fields, nonduplicate short spectral summaries, low pitch, colour,
# and three short-spectrum planes. Exclude every T6 posterior and context.
POOL = np.r_[0:361, 385:497, 553:993]
ARMS = ('source', 'mined', 'paired', 'tail')
D = 124
WIDTH = 64
EPOCHS = 16
SEED = 129337
BATCH = 2048
PAIR_BATCH = 128
LR = .004
CUTOFF = .25
PREFIX = 'kick50-'
START = time.monotonic()


def log(*args):
    print(f'{time.monotonic()-START:.1f}s',
          f'{resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024:.1f}MiB', *args, flush=True)


def acoustics(b, ii, cols):
    # Avoid allocating the full n-proposal matrix on a large panel.
    result = np.empty((len(ii), len(cols)), 'f4')
    for start in range(0, len(ii), 4096):
        part = ii[start:start+4096]
        v = SimpleNamespace(n=len(part))
        for key in ('x', 'z', 'low', 'colour', 'patch', 'p'):
            setattr(v, key, getattr(b, key)[part])
        result[start:start+len(part)] = features(v, cols)
    return result


def exposure(b):
    # Time-local truth and actors are used for sampling and supervision only.
    nearest = np.zeros(b.n, bool)
    bass = np.zeros(b.n, bool)
    anchor = b.one.any(axis=1)
    for (lo, hi), row in zip(b.bounds, b.rows, strict=True):
        if hi <= lo:
            continue
        dist = np.full(hi-lo, .0500001)
        for act in row.get('actors', []):
            gap = np.abs(b.times[lo:hi]-act['time'])
            j = int(gap.argmin())
            if gap[j] < .023:
                anchor[lo+j] = True
            isbass = act.get('family') == 'bass' or (not act.get('family') and act['kind'] == 5)
            if isbass:
                bass[lo:hi] |= gap <= .0500001
            near = gap < dist
            nearest[lo:hi][near] = isbass
            dist[near] = gap[near]
    # Genuine kick takes priority. Protect coexisting bass. Nearest actor
    # attribution, not merely any bass, identifies the specific error group.
    real = b.d[:, 0] <= .0500001
    category = np.where(real, 2+bass.astype('i4'), nearest.astype('i4'))
    pairs = b.pairs[b.pairs[:, 2] == 0, :2].copy()
    pairs = pairs[~real[pairs[:, 0]]]
    assert real[pairs[:, 1]].all()
    anchor[pairs.ravel()] = True
    mined = b.p[:, 0] >= CUTOFF
    ii = np.flatnonzero(anchor | mined)
    loc = np.cumsum(anchor | mined)-1
    category = category[ii]
    counts, weights = [], []
    for mask in (anchor[ii], mined[ii]):
        ct = np.bincount(category[mask], minlength=4)
        counts.append(ct.tolist())
        weights.append(mask*b.levels[ii]/np.sqrt(np.maximum(ct[category], 1)))
    stats = dict(source=b.digest, anchors=counts[0], mined=counts[1], n=len(ii),
                 accepted=np.bincount(category[b.p[ii, 0] >= cuts[0]], minlength=4).tolist(),
                 pairs=len(pairs), all=b.n)
    return (acoustics(b, ii, POOL), category, np.column_stack(weights), loc[pairs],
            b.p[ii, 0].copy(), stats)


def nominate(rows):
    # Conditional linear forward selection, using acoustic anchors alone.
    # Accumulate uncentered sufficient statistics in small blocks.
    n = len(POOL)
    g = np.zeros((n+2, n+2))
    for x, group, w, *_ in rows:
        for i in range(0, len(x), 1024):
            keep = w[i:i+1024, 0] > 0
            if not keep.any():
                continue
            block = np.ones((int(keep.sum()), n+2))
            block[:, :n] = x[i:i+1024][keep]
            block[:, n] = np.where(group[i:i+1024][keep] >= 2, 1., -1.)
            block *= np.sqrt(w[i:i+1024, 0][keep, None])
            g += block.T @ block
    assert abs(g[-1, -1]-1) < 1e-5
    h = g[:-1, :-1] - np.outer(g[:-1, -1], g[-1, :-1])/g[-1, -1]
    sigma = np.sqrt(np.maximum(h.diagonal()[:-1], .05**2))
    h += np.diag(.05*np.maximum(.001, h.diagonal()))
    selected = []
    for _ in range(D):
        gain = h[:-1, -1]**2 / np.maximum(1e-8, h.diagonal()[:-1])
        gain[selected] = -np.inf
        j = int(np.argmax(gain))
        selected.append(j)
        v = h[:, j].copy()
        h -= np.outer(v, v) / v[j]
    return np.array(selected), (g[:-2, -1]/g[-1, -1])[selected], sigma[selected]


def collect(paths):
    rows = []
    inputs = {}
    offset = 0
    totals = np.zeros((4, 2))
    for key in fit:
        b = panel(*paths, key)
        assert b.training
        x, y, w, pair, p, inputs[key] = exposure(b)
        for j in range(4):
            totals[j] += w[y == j].sum(0)
        rows.append((x, y, w, pair+offset, p))
        offset += len(y)
        del x, y, w, pair, p, b
        gc.collect()
        s = inputs[key]
        log(key, s['n'], 'anchors', s['anchors'], 'mined', s['mined'], 'pairs', s['pairs'])
    assert (totals > 0).all()
    for _, y, w, *_ in rows:
        w /= 4*totals[y]
    selected, mean, scale = nominate(rows)
    columns = POOL[selected].tolist()
    x = np.empty((offset, D), dtype='f4')
    i = 0
    for data, *_ in rows:
        x[i:i+len(data)] = data[:, selected]
        i += len(data)
    y, w, pairs, p = [np.concatenate(a) for a in list(zip(*rows))[1:]]
    assert (y[pairs[:, 0]] < 2).all() and (y[pairs[:, 1]] >= 2).all()
    assert np.isfinite(x).all() and np.allclose(w.sum(0), 1.)
    log('training', len(x), len(pairs), 'columns', columns)
    return x, y, w, pairs, p, columns, mean.astype('f4'), scale.astype('f4'), inputs


def auc(positive, negative):
    n, m = len(positive), len(negative)
    if n*m == 0:
        return None
    r = rankdata(np.r_[positive, negative])
    return float((r[:n].sum()-n*(n+1)/2)/(n*m))


def training_diagnostics(z, y, pairs, p):
    z0, z1 = z[pairs[:, 0]], z[pairs[:, 1]]
    same = p >= cuts[0]
    return dict(pairedHigher=float((z1 > z0).mean()),
                pairedGapMedian=float(np.median(z1-z0)),
                acceptedBassAUC=auc(z[same & (y >= 2)], z[same & (y == 1)]),
                acceptedCoincidentAUC=auc(z[same & (y == 3)], z[same & (y == 1)]),
                acceptedGroupQuantiles=[np.quantile(z[same & (y == k)], [.01, .1, .5, .9, .99]).tolist()
                                       for k in range(4)])


def train(arm, items, out):
    import torch
    from torch import nn
    from torch.nn import functional as fn
    from learn6 import simulated
    x, group, weights, pairs, p, columns, mean, scale, inputs = items
    # Keep identical initial parameters, row permutations and dropout masks
    # across arms. Pair selection has its own independent generator.
    torch.manual_seed(SEED)
    gen = torch.Generator().manual_seed(SEED+1)
    first, last = nn.Linear(D, WIDTH), nn.Linear(WIDTH, 1)
    opt = torch.optim.AdamW([*first.parameters(), *last.parameters()],
                            lr=LR, weight_decay=.05, foreach=False)
    mu = torch.from_numpy(mean)
    sd = torch.from_numpy(scale)
    data = torch.from_numpy(x)
    target = torch.from_numpy(group >= 2)
    pair = torch.from_numpy(pairs)
    w = torch.from_numpy((weights[:, 0] if arm == 'source' else weights.mean(1)).astype('f4'))
    def fold():
        matrix = first.weight / sd
        return matrix, first.bias - matrix @ mu
    def forward(ii, quant, noise):
        # Quantize the actual deployment matrix, after folding transition
        # from centered, scaled training coordinates into the first layer.
        matrix, bias = fold()
        h = torch.tanh(fn.linear(data.index_select(0, ii), simulated(matrix, quant), bias))
        if noise:
            h = fn.dropout(h, .125)
        return fn.linear(h, simulated(last.weight, quant), last.bias)[:, 0]
    losses = []
    chunks = (len(x)+BATCH-1)//BATCH
    for epoch in range(EPOCHS):
        opt.param_groups[0]['lr'] = LR*(1-.89*(epoch/EPOCHS)**2)
        quant = epoch >= EPOCHS//2
        steps = []
        for ii in torch.randperm(len(x)).tensor_split(chunks):
            q = forward(ii, quant, True)
            real = target[ii]
            t = q[real]
            a = w[ii][real]
            b = w[ii][~real]
            a = a/a.sum().clamp_min(1e-12)
            b = b/b.sum().clamp_min(1e-12)
            protect = (a * fn.softplus(-t)).sum()
            if arm == 'tail':
                risk = fn.softplus(torch.logsumexp(a.clamp_min(1e-30).log()-t, 0))
                protect = (protect+risk)/2
            reject = (b * fn.softplus(q[~real])).sum()
            loss = .5*(protect + reject)
            if arm in ('paired', 'tail'):
                which = torch.randint(len(pair), (PAIR_BATCH,), generator=gen)
                twin = forward(pair[which].reshape(-1), quant, False).reshape(-1, 2)
                loss = loss + .25*fn.softplus(1+twin[:, 0]-twin[:, 1]).mean()
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
            steps.append(float(loss.detach()))
        losses.append(float(np.mean(steps)))
    with torch.no_grad():
        matrix, bias = fold()
        layers = [(matrix.numpy().T.copy(), bias.numpy().copy()),
                  (last.weight.numpy().T.copy(), last.bias.numpy().copy())]
    net = encode(0, columns, layers, skip=0.)
    assert net['bytes'] == 8776
    prediction = predict(net, x, p)
    diag = training_diagnostics(prediction, group, pairs, p)
    stats = dict(baseline=LOCK, arm=arm, train=inputs, training=diag, size=len(x), pairs=len(pair),
                 prior=training_diagnostics(np.log((p+1e-8)/(1-p+1e-8)), group, pairs, p),
                 epochs=losses, model=net['digest'], seed=SEED, code=sha(Path(__file__).read_bytes()),
                 api=sha((HERE.parent/'lab50.py').read_bytes()), python=platform.python_version(),
                 torch=str(torch.__version__), numpy=np.__version__, threads=torch.get_num_threads())
    write(out/(PREFIX+arm+'.json'), net)
    write(out/(PREFIX+arm+'-fit.json'), stats)
    log(arm, net['bytes'], net['digest'], 'final loss', round(losses[-1], 4), diag)


def main(paths, out, arms):
    assert set(arms) <= set(ARMS) and len(arms) == len(set(arms))
    out.mkdir(exist_ok=True, parents=True)
    for arm in arms:
        assert not (out/(PREFIX+arm+'.json')).exists()
    items = collect(paths)
    gc.collect()
    # Load torch only after releasing the mapped panels and feature pool.
    import torch
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.use_deterministic_algorithms(True)
    for arm in arms:
        train(arm, items, out)


if __name__ == '__main__':
    main(tuple(map(Path, sys.argv[1:4])), Path(sys.argv[4]), sys.argv[5:] or ARMS)
