"""Compare single-frame and max-over-proposals kick supervision.

Use the same conditional verifier columns, scoring and size as the earlier
bass experiment. A true onset or confusable absence carries the same mass
in both conditions. All grouping happens on the training partition only.
"""
import base64
import platform
import sys
from pathlib import Path

import numpy as np
import torch
from torch import nn
from torch.nn import functional as fn

from collection6 import Panel, fit, home, locked, sha, store
from experiment_bass6 import columns, margin
from learn6 import simulated, quantized
from measure6 import MAXIMUM, cuts3
from pitch6 import add_pitch

arms = {f'gx6_{source}_{level}': (float(source == 'prior'), level == 'bag')
        for source in ('sound', 'prior') for level in ('frame', 'bag')}


def groups(b, available, anchor):
    """Assign a proposal to a single kick first, then the nearest actor.

    Two possible negatives farther apart than the kick exclusion interval
    can both survive. Split them even if the same actor was nearest.
    """
    category = np.zeros(b.n, dtype='i8')
    out = []
    for (lo, hi), row in zip(b.bounds, b.rows, strict=True):
        ids = np.flatnonzero(available[lo:hi]) + lo
        if not len(ids):
            continue
        times = b.times[ids]
        stamps = [time for k, time in row['truth'] if k == 0]
        actors = row.get('actors', [])
        onset = {}
        if stamps:
            nearest = np.abs(times[:, None]-stamps).argmin(1)
        if actors:
            distance = np.abs(times[:, None]-[a['time'] for a in actors])
            actor = distance.argmin(1)
        for j, index in enumerate(ids):
            if b.d[index, 0] <= .0500001:
                category[index] = 2
                key = (2, nearest[j])
            elif actors and distance[j, actor[j]] < .0500001:
                a = actors[actor[j]]
                category[index] = int(a.get('family') == 'bass' or
                                      (not a.get('family') and a['kind'] == 5))
                key = (category[index], actor[j])
            else:
                key = (0, -1)
            parts = onset.setdefault(key, [[]])
            if key[0] != 2 and parts[-1] and times[j]-b.times[parts[-1][0]] >= .070:
                parts.append([])
            parts[-1].append(index)
        for (kind, _), parts in onset.items():
            for block in parts:
                if not any(anchor[j] for j in block):
                    continue
                # The narrow subset, if different and supported, shares
                # an onset's weight with its wider bag. Only one example
                # is used if the two timing windows have the same slots.
                narrow = [j for j in block if b.d[j, 0] <= .0250001]
                if kind == 2 and narrow and narrow != block and any(anchor[j] for j in narrow):
                    out.extend([(kind, block, .5), (kind, narrow, .5)])
                else:
                    out.append((kind, block, 1.))
    return category, out


def examples(root, cache):
    # Match the exact coarse scoring eligibility floor. A proposal below
    # this level cannot pass even after the largest allowed upward change.
    c = cuts3(0)[0]
    floor = np.log(c/(1.-c))-MAXIMUM-1e-5
    samples, features, records = [], [], {}
    offset = 0
    for key in fit:
        b = Panel(root, cache, key, True)
        add_pitch(root, cache, b)
        p = b.p[:, 0]
        logits = np.log((p+1e-8)/(1-p+1e-8)).clip(-14, 14)
        available = logits >= floor
        anchor = p >= margin
        assert np.all(available[anchor])
        category, data = groups(b, available, anchor)
        y = category[anchor]
        # Reproduce the original motion columns from the training panels,
        # without requiring an existing verifier, its scores or a label
        # from any development panel.
        n = np.bincount(y, minlength=3)
        samples.append((b.z[anchor], y, b.levels[anchor]/np.sqrt(n[y])))
        sizes = np.zeros(3)
        multi = np.zeros(3)
        used = np.zeros(b.n, bool)
        for target, block, mass in data:
            sizes[target] += mass
            if len(block) > 1:
                multi[target] += mass
            used[block] = True
        assert np.all(used[anchor])
        indices = np.cumsum(used)-1+offset
        features.append((b.z[used], logits[used]))
        for target, block, mass in data:
            importance = b.levels[block[0]]*mass/np.sqrt(sizes[target])
            yield (target, indices[block], importance)
        count = int(used.sum())
        offset += count
        entry = dict(anchors=n.tolist(), events=sizes.tolist(), multi=multi.tolist(), slots=count)
        records[key] = dict(source=b.digest, **entry)
        print(key, entry, flush=True)
        del b
    z, y, w = (np.concatenate(part) for part in zip(*samples))
    for target in range(3):
        i = y == target
        w[i] /= w[i].sum()
    cols = columns(z, y, w)
    assert 19 <= min(cols) and max(cols) >= 192 and len(set(cols)) == 19
    x, prior = (np.concatenate(part) for part in zip(*features))
    yield x[:, cols], prior, cols, records


def build(root, cache):
    samples = list(examples(root, cache))
    x, prior, cols, records = samples.pop()
    target, slots, mass = zip(*samples)
    indices = np.full((len(samples), max(map(len, slots))), -1, dtype='i8')
    for j, ix in enumerate(slots):
        indices[j, :len(ix)] = ix
    y = np.array(target)
    w = np.array(mass)
    for k in range(3):
        i = y == k
        w[i] /= w[i].sum()
    print('columns', cols, 'observations', len(y), 'width', indices.shape[1], flush=True)
    arrays = [np.ascontiguousarray(x), prior.astype('f4'), indices, y, w.astype('f4')]
    return (*(torch.from_numpy(a) for a in arrays), cols, records)


def objective(evidence, valid, y, w, pool):
    # Reuse the tail-protecting positive objective from experiment_bass6.
    # Frame control divides each onset's weight across its eligible slots.
    # The bag treatment assigns the same mass to the strongest logit only,
    # including for negatives. No bag labels or max pooling at inference.
    if pool:
        z = evidence.masked_fill(~valid, -torch.inf).max(1).values
        protected = -z
        rejected = fn.softplus(z)
    else:
        count = valid.sum(1)
        protected = torch.logsumexp((-evidence).masked_fill(~valid, -torch.inf), 1)-count.log()
        rejected = (fn.softplus(evidence)*valid).sum(1)/count
    positive = y == 2
    weights = w[positive]/w[positive].sum()
    keep = fn.softplus(torch.logsumexp(weights.log()+protected[positive], 0))
    avoid = evidence.new_zeros(())
    for kind in (0, 1):
        i = y == kind
        avoid += (w[i]*rejected[i]).sum()/w[i].sum().clamp_min(1e-12)
    return .5*keep+.25*avoid


def train(name, dataset, out):
    x, prior, indices, target, mass, cols, records = dataset
    skip, pool = arms[name]
    files = ['collection6.py', 'learn6.py', 'measure6.py', 'experiment_bass6.py',
             'pitch6.py', 'envelope6.py', 'low-pitch.ts', 'low-cache.mjs', 'experiment_bag6.py']
    code = {k: sha((home/k).read_bytes()) for k in files}
    config = dict(columns=cols, width=6, outputs=[0], skip=skip, lowPitch=True,
                  featureCode=code['pitch6.py'], task=code['envelope6.py'], pool=pool,
                  margin=margin, seed=129337, epochs=16, batch=2048, lr=.009,
                  decay=.015, dropout=.065, qat=True)
    torch.manual_seed(config['seed'])
    first, last = nn.Linear(19, 6), nn.Linear(6, 1)
    opt = torch.optim.AdamW([*first.parameters(), *last.parameters()],
                            lr=config['lr'], weight_decay=config['decay'], foreach=False)
    losses = []
    for epoch in range(config['epochs']):
        fraction = epoch/config['epochs']
        opt.param_groups[0]['lr'] = config['lr']*(1-.89*fraction**2)
        quant = fraction >= .5
        chunks = (len(target)+config['batch']-1)//config['batch']
        for i in torch.randperm(len(target)).tensor_split(chunks):
            ix = indices.index_select(0, i)
            valid = ix >= 0
            active = ix[valid]
            h = torch.tanh(fn.linear(x.index_select(0, active), simulated(first.weight, quant), first.bias))
            z = fn.linear(fn.dropout(h, config['dropout']), simulated(last.weight, quant), last.bias)[:, 0]
            if skip:
                z = z + skip*prior.index_select(0, active)
            evidence = z.new_zeros(ix.shape).masked_scatter(valid, z)
            loss = objective(evidence, valid, target[i], mass[i], pool)
            losses.append(float(loss.detach()))
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
    layers = [(layer.weight.detach().numpy().T.copy(), layer.bias.detach().numpy().copy())
              for layer in (first, last)]
    raw = quantized(layers)
    assert len(raw) + len(cols) == 195
    result = dict(name=name, config=config, lock=locked, rows=len(x), observations=len(target),
                  paired=0, code=code, inputs=records, loss=float(np.mean(losses)),
                  env=dict(numpy=np.__version__, torch=str(torch.__version__),
                           python=platform.python_version(), threads=torch.get_num_threads()),
                  float=[(x.tolist(), b.tolist()) for x, b in layers],
                  int8=base64.b64encode(raw).decode(), payload=sha(raw), bytes=len(raw))
    store(out/(name+'-head.json'), result)
    print(name, len(x), result['loss'], sha(raw)[:10], flush=True)


def main(root, cache, out, names):
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    assert names and all(name in arms for name in names) and len(names) == len(set(names))
    data = build(root, cache)
    for name in names:
        train(name, data, out)


if __name__ == '__main__':
    main(*map(Path, sys.argv[1:4]), sys.argv[4:] or list(arms))
