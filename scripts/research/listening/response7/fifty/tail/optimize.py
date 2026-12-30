"""Fit on screened proposals. The cross-fit scores never enter the network."""
from types import SimpleNamespace
import time
import numpy as np
from scipy.special import expit

from cases import columns
from lab50 import encode, predict


def rounded(w):
    s = np.maximum(np.max(np.abs(w), 0) / np.float32(127.), np.float32(1e-10))
    return np.rint(w / s).clip(-127, 127) * s


class Model:
    def __init__(self, x, allowed, hidden, seed):
        rng = np.random.default_rng(seed)
        # Estimate normalization on just this fit's training partition.
        index = rng.choice(allowed, min(16000, len(allowed)), replace=False)
        sample = x[index]
        self.mean = sample.mean(0, dtype='f8').astype('f4')
        self.scale = sample.std(0).clip(.09, 2.).astype('f4')
        size = (x.shape[1], *hidden, 1)
        self.values = []
        for wi, wo in zip(size, size[1:]):
            w = rng.normal(0., np.sqrt(1.6 / (wi + wo)), (wi, wo)).astype('f4')
            self.values += [w, np.zeros(wo, 'f4')]
        self.m = [np.zeros_like(p) for p in self.values]
        self.v = [np.zeros_like(p) for p in self.values]

    def forward(self, raw, rng=None, qat=False):
        def drop(x, rate):
            if rng is None:
                return x, 1.
            m = (rng.random(x.shape, dtype=np.float32) >= rate).astype('f4') / np.float32(1. - rate)
            return x * m, m
        x, _ = drop((raw - self.mean) / self.scale, .055)
        self.cache = []
        for j in range(0, len(self.values), 2):
            w, b = self.values[j:j + 2]
            if qat:
                w = rounded(w / self.scale[:, None]) * self.scale[:, None] if j == 0 else rounded(w)
            z = x @ w + b
            if j == len(self.values) - 2:
                self.cache.append((x, w, 1.))
                return z[:, 0]
            h = np.tanh(z)
            y, mask = drop(h, .17 if j == 0 else .09)
            self.cache.append((x, w, mask * (1. - h * h)))
            x = y

    def gradients(self, dz):
        g = dz[:, None]
        gradients = []
        for j in reversed(range(len(self.cache))):
            x, w, deriv = self.cache[j]
            g = g * deriv
            gradients[0:0] = [x.T @ g, g.sum(0)]
            if j:
                g = g @ w.T
        return gradients

    def update(self, dz, step, count):
        grads = self.gradients(dz)
        schedule = .12 + .88 * np.cos(.5 * np.pi * step / count) ** 2
        lr = np.float32(.0046 * schedule)
        alpha = lr * np.float32(np.sqrt(1. - .999 ** step) / (1. - .9 ** step))
        for p, m, v, g in zip(self.values, self.m, self.v, grads, strict=True):
            m *= .9
            m += .1 * g
            v *= .999
            v += .001 * g * g
            if p.ndim == 2:
                p *= 1. - lr * .035
            p -= alpha * m / (np.sqrt(v) + 1e-8)

    def export(self):
        layers = []
        for j in range(0, len(self.values), 2):
            w, b = self.values[j:j + 2]
            if j == 0:
                w = w / self.scale[:, None]
                b = (b - self.mean.astype('f8') @ rounded(w)).astype('f4')
            layers.append((w, b))
        net = encode(1, columns(), layers)
        assert net['bytes'] == 11596
        return net


def samples(t, allowed):
    good = t['event'] >= 0
    valid = np.zeros(len(t), bool)
    valid[allowed] = True
    y = valid & good
    ghost = y & t['solo'] & t['weak']
    unsafe = valid & ~good
    pools = SimpleNamespace(positive=np.flatnonzero(y), ghost=np.flatnonzero(ghost),
                            early=np.flatnonzero(ghost & t['delayed']),
                            any=np.flatnonzero(unsafe),
                            high=np.flatnonzero(unsafe & (t['prior'] > -2.95)),
                            removed=np.flatnonzero(unsafe & t['removed']),
                            boundary=np.flatnonzero(unsafe & t['uncertain']))
    assert all(len(v) for v in vars(pools).values())
    return pools


def draw(rng, seq, n):
    return seq[rng.integers(len(seq), size=n)]


def objective(z, ranked, selective):
    # 192 eligible positive observations then 576 unsafe. Use the same
    # ordinary objective on all heads. Only the final 192 slots can affect
    # the extra loss. The control still draws them to preserve dropout.
    dz = np.zeros_like(z)
    dz[:768] = expit(z[:768])
    dz[:192] -= 1.
    dz[:768] /= 768.
    if ranked:
        # Contrast against the currently hardest of the out-of-fold false
        # rivals in this batch. Restrict only the selective model's targets
        # to its more credible candidates. Selection is a stop-gradient.
        p = np.arange(768, 864)
        n = np.arange(864, 960)
        n = n[np.argpartition(z[n], -32)[-32:]]
        if selective:
            p = p[np.argpartition(z[p], -32)[-32:]]
        derivative = expit(1.5 + z[n][None, :] - z[p][:, None])
        derivative *= .13 / derivative.size
        dz[p] -= derivative.sum(1)
        dz[n] += derivative.sum(0)
    return dz


def fit_network(x, t, allowed, style, rivals=None):
    scout = style == 'scout'
    selective = style == 'tailGhost'
    ranked = style in ('tailRivals', 'tailGhost')
    pools = samples(t, allowed)
    seed = 872314 if scout else 641221
    model = Model(x, allowed, (40,) if scout else (64, 16), seed)
    steps = 330 if scout else 1050
    rng = np.random.default_rng(seed + 1)
    dropout = np.random.default_rng(seed + 2)
    start = time.monotonic()
    # The control and ranked fits use exactly the same base samples.
    positive = pools.positive if not selective else pools.ghost
    extra_pos = pools.early if scout else rivals.champions
    extra_neg = pools.high if scout else rivals.errors
    for step in range(1, steps + 1):
        ix = np.concatenate((
            draw(rng, positive, 120), draw(rng, pools.early, 72),
            draw(rng, pools.any, 264), draw(rng, pools.high, 160),
            draw(rng, pools.removed, 96), draw(rng, pools.boundary, 56),
            draw(rng, extra_pos, 96), draw(rng, extra_neg, 96)))
        # The scout does not need the final pair batch.
        if scout:
            ix = ix[:768]
        z = model.forward(x[ix], dropout, not scout and step > 805)
        model.update(objective(z, ranked, selective), step, steps)
        if step in (330, 805, 1050):
            print(style, step, round(time.monotonic() - start, 1), flush=True)
    if scout:
        return model
    net = model.export()
    ix = allowed[::151]
    train_z = model.forward(x[ix], qat=True)
    wire_z = predict(net, x[ix], np.full(len(ix), .5))
    err = np.max(np.abs(train_z - wire_z))
    assert err < .00015, err
    return net, float(err)


def distinct(scores, ids, key):
    # One winner per group. Sort those winners by descending score.
    ordered = ids[np.argsort(-scores[ids], kind='stable')]
    first = np.unique(key[ordered], return_index=True)[1]
    return ordered[np.sort(first)]


def mine(x, t):
    champions, errors, records = [], [], []
    for side in (0, 1):
        train = np.flatnonzero(t['part'] == 1 - side)
        query = np.flatnonzero(t['part'] == side)
        probe = fit_network(x, t, train, 'scout')
        score = np.full(len(t), np.nan, 'f4')
        for a in range(0, len(query), 4096):
            i = query[a:a + 4096]
            score[i] = probe.forward(x[i])
        f = samples(t, query)
        # Avoid letting a repeated erroneous sound from one clip fill the
        # entire top list. The repeated clip variants stay in the same split.
        best = distinct(score, f.early, t['event'])
        hardest = distinct(score, f.any, t['clip'])
        p = best[:max(1, len(best) // 2)]
        n = hardest[:min(len(hardest), max(160, len(f.any) // 250))]
        assert np.isfinite(score[p]).all() and np.isfinite(score[n]).all()
        champions.append(p)
        errors.append(n)
        records.append(dict(queryPart=side, targetEvents=len(best), selected=len(p),
                            negativeCandidates=len(f.any), uniqueClips=len(hardest), rivals=len(n)))
        print('cross-fit', records[-1], flush=True)
    return SimpleNamespace(champions=np.concatenate(champions), errors=np.concatenate(errors),
                           records=records)
