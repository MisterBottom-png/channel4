"""Fit a conditional kick verifier on training proposals near or above the
frozen operating point. Each model sees only acoustics, never the existing
class scores. The ordinary decoder still has the unchanged base log odds.

Compare mean loss with a soft maximum over the losses for real kicks and
then restrict negative supervision to bass confusions. Cross these three
conditions with the original acoustic bank and the low-motion extension.
"""
import base64
import platform
import sys
from pathlib import Path

import numpy as np
import torch
from torch import nn
from torch.nn import functional as fn

from collection6 import Panel, cuts, fit, home, locked, sha, store
from learn6 import quantized, simulated
from pitch6 import add_pitch

arms = {f'bx6_{bank}_{method}': (bank, method)
        for bank in ('base', 'motion') for method in ('mean', 'protect', 'bass')}
margin = .25


def examples(root, cache, motion):
    rows, inputs = [], {}
    for key in fit:
        b = Panel(root, cache, key, True)
        common = b.digest.copy()
        if motion:
            add_pitch(root, cache, b)
        # Use the same nearest-actor definition as attacks.mjs. A kick
        # within the wider scoring tolerance always gets protection, even
        # if a different actor is closer. This is proposal supervision,
        # never a substitute for matching detections to references.
        bass = np.zeros(b.n, bool)
        for (lo, hi), row in zip(b.bounds, b.rows, strict=True):
            nearest = np.full(hi-lo, .0500001)
            for a in row.get('actors', []):
                d = np.abs(b.times[lo:hi]-a['time'])
                closer = d < nearest
                nearest[closer] = d[closer]
                bass[lo:hi][closer] = (a.get('family') == 'bass' or
                                       (not a.get('family') and a['kind'] == 5))
        p = b.p[:, 0]
        keep = p >= margin
        # 0 other wrong, 1 bass wrong, 2 protect.
        category = np.where(b.d[:, 0] <= .0500001, 2, bass.astype(int))
        n = np.bincount(category[keep], minlength=3)
        passed = np.bincount(category[p >= cuts[0]], minlength=3)
        entry = dict(near=n.tolist(), passing=passed.tolist())
        inputs[key] = (dict(source=common, **entry), dict(source=b.digest, **entry))
        # Weight by inverse square root of the group size, then equalize
        # the three supervised populations across all training panels.
        target = category[keep]
        rows.append((b.z[keep], target, b.levels[keep]/np.sqrt(n[target])))
        print(key, entry, flush=True)
        del b
    z, y, w = (np.concatenate(part) for part in zip(*rows))
    for category in range(3):
        i = y == category
        w[i] /= w[i].sum()
    return z, y, w, inputs


def columns(z, y, weight):
    # Keep column selection identical across all three objectives.
    # Conditional linear discrimination after accounting for the columns
    # already chosen, with the regularizer used by envelope6.discover.
    x = np.column_stack((z[:, 19:], np.where(y == 2, 1., -1.)))
    w = weight*np.where(y == 2, .5, .25)
    x -= w @ x
    x *= np.sqrt(w)[:, None]
    h = x.T @ x
    h += np.diag(.05*np.maximum(.001, h.diagonal()))
    selected = []
    for _ in range(19):
        gain = h[:-1, -1]**2 / np.maximum(1e-8, h.diagonal()[:-1])
        gain[selected] = -np.inf
        j = int(np.argmax(gain))
        selected.append(j)
        v = h[:, j].copy()
        h -= np.outer(v, v) / v[j]
    return [j+19 for j in selected]


def objective(logits, y, w, method):
    # For an authentic kick, log E exp(BCE) = log(1 + E exp(-logit)).
    # This increases pressure on the left tail of authentic kick scores
    # without using a development threshold or a learned amount of tilt.
    true = y == 2
    weights = w[true] / w[true].sum()
    if method == 'mean':
        protect = (weights * fn.softplus(-logits[true])).sum()
    else:
        protect = fn.softplus(torch.logsumexp(weights.log()-logits[true], 0))
    errors = (1,) if method == 'bass' else (0, 1)
    reject = logits.new_zeros(())
    for category in errors:
        q = y == category
        reject += (w[q]*fn.softplus(logits[q])).sum()/w[q].sum().clamp_min(1e-12)
    return .5*(protect + reject/len(errors))


def train(name, z, y, weights, cols, inputs, out):
    bank, method = arms[name]
    motion = bank == 'motion'
    config = dict(columns=cols, width=6, outputs=[0], skip=0., lowPitch=motion,
                  margin=margin, method=method, seed=129337, epochs=16,
                  batch=2048, lr=.009, decay=.015, dropout=.065, qat=True)
    files = ['collection6.py', 'learn6.py', 'experiment_bass6.py']
    if motion:
        files += ['pitch6.py', 'envelope6.py', 'low-pitch.ts', 'low-cache.mjs']
        config.update(featureCode=sha((home/'pitch6.py').read_bytes()),
                      task=sha((home/'envelope6.py').read_bytes()))
    code = {k: sha((home/k).read_bytes()) for k in files}
    x = torch.from_numpy(np.ascontiguousarray(z[:, cols]))
    target = torch.from_numpy(y)
    w = torch.from_numpy(weights.astype('f4'))
    torch.manual_seed(config['seed'])
    first, last = nn.Linear(19, 6), nn.Linear(6, 1)
    opt = torch.optim.AdamW([*first.parameters(), *last.parameters()],
                            lr=config['lr'], weight_decay=config['decay'], foreach=False)
    losses = []
    for epoch in range(config['epochs']):
        fraction = epoch / config['epochs']
        opt.param_groups[0]['lr'] = config['lr']*(1-.89*fraction**2)
        quant = fraction >= .5
        chunks = (len(x)+config['batch']-1)//config['batch']
        for i in torch.randperm(len(x)).tensor_split(chunks):
            h = torch.tanh(fn.linear(x.index_select(0, i), simulated(first.weight, quant), first.bias))
            logits = fn.linear(fn.dropout(h, config['dropout']), simulated(last.weight, quant), last.bias)
            loss = objective(logits[:, 0], target[i], w[i], method)
            losses.append(float(loss.detach()))
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
    layers = [(layer.weight.detach().numpy().T.copy(), layer.bias.detach().numpy().copy())
              for layer in (first, last)]
    raw = quantized(layers)
    assert len(raw) + len(cols) == 195
    result = dict(name=name, config=config, lock=locked, rows=len(x), paired=0, code=code,
                  inputs={k: v[int(motion)] for k, v in inputs.items()}, loss=float(np.mean(losses)),
                  env=dict(numpy=np.__version__, torch=str(torch.__version__),
                           python=platform.python_version(), threads=torch.get_num_threads()),
                  float=[(x.tolist(), b.tolist()) for x, b in layers],
                  int8=base64.b64encode(raw).decode(), payload=sha(raw), bytes=len(raw))
    store(out/(name+'-head.json'), result)
    print(name, cols, len(x), result['loss'], sha(raw)[:10], flush=True)


def main(root, cache, out, names):
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    assert names and all(name in arms for name in names) and len(names) == len(set(names))
    z, y, w, inputs = examples(root, cache, any(arms[name][0] == 'motion' for name in names))
    for bank, width in [('base', 192), ('motion', 256)]:
        wanted = [name for name in names if arms[name][0] == bank]
        if not wanted:
            continue
        cols = columns(z[:, :width], y, w)
        for name in wanted:
            train(name, z, y, w, cols, inputs, out)


if __name__ == '__main__':
    main(*map(Path, sys.argv[1:4]), sys.argv[4:] or list(arms))
