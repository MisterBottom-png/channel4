"""Fit the same two independent outputs with an extra soft snare contrast.

The control is variants6.simulated. Its ordinary, matched addition and
training-only onset objectives stay in every fit. Only wire-train supplies
the new loss. The real low-velocity contact and its absent rendition share
the kick, cymbal, accompaniment, acoustic processing and trial gain.
"""
import base64
import platform
import sys
from pathlib import Path

import numpy as np
import torch
from torch import nn
from torch.nn import functional as fn

from collection6 import fit, home, locked, read, sha, store
from learn6 import data, inputs, simulated, quantized
from variants6 import standard


def configurations():
    # Each step changes just one item relative to the preceding fit.
    wire = dict(standard, wireLoss=.12, strongest=False, maskedWeight=1.)
    peak = dict(wire, strongest=True)
    buzz = dict(peak, maskedWeight=3.)
    # Substitute four onset/decay columns with evidence of a past
    # cymbal and motion in its upper bands. Same number of input bytes.
    change = {54: 17, 70: 11, 86: 113, 109: 119}
    bands = dict(buzz, columns=[change.get(k, k) for k in buzz['columns']])
    return dict(sx6wire=wire, sx6peak=peak, sx6buzz=buzz, sx6bands=bands)


def interventions(bank, config):
    """Use actual proposals for both ends. Never create an onset at a label."""
    assert bank.training and bank.name == 'wire-train'
    labels = read(bank.targets)
    assert sha(bank.targets.read_bytes()) == bank.digest['target']
    assert labels['fold'] == 'train' and labels['source'] == bank.source
    rows = labels['labels']
    assert len(rows) == len(bank.bounds) == 288 * 3
    hard = config['strongest']

    def select(i, t, positive):
        a, b = bank.bounds[i]
        gap = np.abs(bank.times[a:b] - t)
        valid = gap < .023
        if not positive:
            if hard:
                valid = gap <= .0500001
            # A background snare can legitimately be matched, even
            # in an absent rendition. Never rank that hit as a negative.
            valid &= bank.d[a:b, 1] > .0500001
        ids = np.flatnonzero(valid)
        if not len(ids):
            return None
        j = np.argmax(bank.p[a + ids, 1]) if hard else np.argmin(gap[ids])
        return int(a + ids[j])

    pairs, weights, masked = [], [], []
    events = 0
    for i in range(0, len(rows), 3):
        absent, soft, scaled = rows[i:i + 3]
        assert [x['intervention'] for x in (absent, soft, scaled)] == ['absent', 'soft', 'scaled']
        for field in ('seed', 'digest', 'source', 'condition', 'kit'):
            assert absent[field] == soft[field] == scaled[field]
        n = len(absent['actors'])
        assert soft['actors'] == scaled['actors'] and soft['actors'][:n] == absent['actors']
        for actor in soft['actors'][n:]:
            assert actor['kind'] == 1 and actor['weak'] and actor['role'] == 'direct'
            events += 1
            t = actor['time']
            a, b = select(i, t, False), select(i + 1, t, True)
            if a is None or b is None:
                continue
            assert not bank.y[a, 1] and bank.y[b, 1]
            close = {k for k, at in absent['truth'] if abs(at - t) <= .0500001}
            buzz = 0 in close and absent['source'] in ('dirty', 'dirtiest')
            joint = 0 in close and 2 in close
            wash = 0 in close and absent['condition'] == 'wash'
            pairs.append([a, b])
            masked.append([buzz, joint, wash])
            weights.append(config['maskedWeight'] if buzz or joint or wash else 1.)
    a = np.asarray(pairs)
    # The logit model only consumes the ordinary single-mixture features.
    x = torch.from_numpy(bank.z[a][:, :, config['columns']].copy())
    w = torch.tensor(weights, dtype=torch.float32)
    m = np.asarray(masked)
    details = dict(direct=events, pairs=len(a), buzz=int(m[:, 0].sum()), joint=int(m[:, 1].sum()),
                   wash=int(m[:, 2].sum()), focused=int(m.any(axis=1).sum()),
                   indices=sha(a.astype('<i8').tobytes()))
    return x, w / w.mean(), details


def run(dataset, c, folder, name):
    assert [b.name for b in dataset] == fit and all(b.training for b in dataset)
    assert c['outputs'] == [1, 2] and c['width'] == len(set(c['columns'])) == 24
    assert max(c['columns']) < 192 and not c['skip']
    torch.manual_seed(c['seed'])
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    x, _, y, weight, aux, pairs, summary = inputs(dataset, c)
    wire, importance, audit = interventions(next(b for b in dataset if b.name == 'wire-train'), c)
    print(name, audit, flush=True)
    first, outcome, extra = nn.Linear(24, 24), nn.Linear(24, 2), nn.Linear(24, 4)
    params = [p for layer in (first, outcome, extra) for p in layer.parameters()]
    optimizer = torch.optim.AdamW(params, lr=c['lr'], weight_decay=c['decay'], foreach=False)
    # Use a separate sampler so that the ordinary batches, initial weights,
    # matched addition samples and dropout masks are unchanged from simulated.
    rng = torch.Generator().manual_seed(483711)
    steps = (len(x) + c['batch'] - 1) // c['batch']
    pos = torch.arange(96)
    outputs = torch.arange(2)[None, :]
    total = 0.
    for epoch in range(c['epochs']):
        optimizer.param_groups[0]['lr'] = c['lr'] * (1 - .89 * (epoch / c['epochs']) ** 2)
        order = torch.randperm(len(x))
        sample = torch.randint(len(pairs), (steps, 96))
        control = torch.randint(len(wire), (steps, 96), generator=rng)
        qat = c['qat'] and epoch * 2 >= c['epochs']
        for j, i in enumerate(order.split(c['batch'])):
            a, b, k, _ = pairs[sample[j]].T
            f = x.index_select(0, torch.cat([i, a, b]))
            hidden = simulated(first.weight, qat)
            final = simulated(outcome.weight, qat)
            h = torch.tanh(fn.linear(f, hidden, first.bias))
            logits = fn.linear(fn.dropout(h, c['dropout']), final, outcome.bias)
            cost = fn.binary_cross_entropy_with_logits(logits[:len(i)], y[i], reduction='none')
            loss = (weight[i] * cost).mean()
            before, after = logits[len(i):].chunk(2)
            loss += c['rank'] * fn.softplus(1.3 - (after - before)[pos, k]).mean()
            absent = (y[b] == 0) & (y[a] == 0) & (outputs != k[:, None])
            move = (fn.relu(torch.sigmoid(after) - torch.sigmoid(before) - .03) * absent).mean()
            loss += c['stable'] * (fn.softplus(before[pos, k]).mean() + 1.6 * move)
            fresh = fn.binary_cross_entropy_with_logits(extra(h[:len(i)]), aux[i], reduction='none')
            loss += c['aux'] * ((1 + 2 * aux[i]) * fresh).mean()

            # Do not reward an increased score on both sides of the
            # comparison. Penalize the omitted strike's absolute logit.
            ids = control[j]
            s = torch.tanh(fn.linear(wire[ids], hidden, first.bias))
            off, on = fn.linear(s, final[:1], outcome.bias[:1]).squeeze(-1).T
            contrast = fn.softplus(1.3 + off - on) + .75 * fn.softplus(off)
            loss += c['wireLoss'] * (importance[ids] * contrast).mean()
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            optimizer.step()
            total += float(loss.detach())

    layers = [(m.weight.detach().numpy().T.copy(), m.bias.detach().numpy().copy())
              for m in (first, outcome)]
    raw = quantized(layers)
    assert len(raw) == 832
    code = ['collection6.py', 'learn6.py', 'variants6.py', 'experiment_snare6.py']
    record = dict(name=name, config=c, lock=locked, inputs=summary, paired=len(pairs), rows=len(x),
                  wirePairs=audit, loss=total / (steps * c['epochs']),
                  env=dict(numpy=np.__version__, torch=str(torch.__version__),
                           python=platform.python_version(), threads=torch.get_num_threads()),
                  code={k:sha((home / k).read_bytes()) for k in code},
                  float=[(w.tolist(), b.tolist()) for w, b in layers],
                  int8=base64.b64encode(raw).decode(), payload=sha(raw), bytes=len(raw))
    store(folder / (name + '-head.json'), record)
    print(name, len(x), len(pairs), record['payload'], flush=True)


if __name__ == '__main__':
    root, cache, out = map(Path, sys.argv[1:4])
    configs = configurations()
    names = sys.argv[4:] or list(configs)
    assert len(set(names)) == len(names) and set(names) <= set(configs)
    train = data(root, cache)
    for name in names:
        run(train, configs[name], out, name)
