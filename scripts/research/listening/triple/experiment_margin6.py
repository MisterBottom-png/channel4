"""Threshold-aware, bounded kick correction on the fixed training bags.

The network predicts a signed change in frozen log odds. Supervision
operates on the best resulting margin in each bag. No bag identifiers,
extra learned threshold or training-only margin enters the wire format.
"""
import base64
import platform
import sys
from pathlib import Path

import numpy as np
import torch
from torch import nn
from torch.nn import functional as fn

from collection6 import cuts, home, locked, sha, store
from experiment_bag6 import build, margin
from learn6 import simulated, quantized
from measure6 import MAXIMUM, cuts3

# Adjacent arms change one variable. Only the final arm reweights bass.
arms = {
    'mx6_margin': dict(retain=False, rms=False, bass=1),
    'mx6_stay':   dict(retain=True,  rms=False, bass=1),
    'mx6_guard':  dict(retain=True,  rms=True,  bass=1),
    'mx6_bass':   dict(retain=True,  rms=True,  bass=2),
}
probabilities = cuts3(0)
assert probabilities[1] == cuts[0]
lower, nominal, upper = np.log(probabilities/(1.-probabilities))
temperature = float((upper-lower)/2.)


def mean(values, weights):
    return (weights*values).sum()/weights.sum().clamp_min(1e-12)


def hinge(distance):
    # One score perturbation defines the smoothing length. The positive
    # and negative targets are the actual adjacent registered log odds.
    return temperature*fn.softplus(distance/temperature)


def objective(residual, prior, valid, target, weights, config):
    # Prior and corrected winners may differ. The exact same candidate
    # mask is used on both sides. Log odds are centered on the unmodified
    # kick threshold. A zero residual is the frozen detector.
    center = prior-nominal
    original = center.masked_fill(~valid, -torch.inf).max(dim=1).values
    corrected = center+residual.clamp(-MAXIMUM, MAXIMUM)
    best = corrected.masked_fill(~valid, -torch.inf).max(dim=1).values
    true = target == 2
    if config['retain']:
        true &= original >= 0
    shortfall = hinge((upper-nominal)-best[true])
    if config['rms']:
        protect = (mean(shortfall.square(), weights[true])+1e-12).sqrt()
    else:
        protect = mean(shortfall, weights[true])
    # Explicitly separate the two negative populations regardless of
    # their relative frequencies. The total negative mass stays fixed.
    excess = hinge(best-(lower-nominal))
    other, bass = target == 0, target == 1
    cost_other = mean(excess[other], weights[other])
    cost_bass = mean(excess[bass], weights[bass])
    reject = (cost_other+config['bass']*cost_bass)/(1.+config['bass'])
    return .5*(protect+reject)


def train(name, dataset, out):
    x, prior, indices, target, mass, cols, records = dataset
    files = ['collection6.py', 'learn6.py', 'measure6.py', 'experiment_bass6.py',
             'pitch6.py', 'envelope6.py', 'low-pitch.ts', 'low-cache.mjs',
             'experiment_bag6.py', 'experiment_margin6.py']
    code = {k: sha((home/k).read_bytes()) for k in files}
    config = dict(columns=cols, width=6, outputs=[0], skip=0., lowPitch=True,
                  featureCode=code['pitch6.py'], task=code['envelope6.py'],
                  anchor=margin, cuts=probabilities.tolist(), change=MAXIMUM,
                  seed=129337, epochs=16, batch=2048, lr=.009, decay=.015,
                  dropout=.065, qat=True, **arms[name])
    torch.manual_seed(config['seed'])
    first, last = nn.Linear(19, 6), nn.Linear(6, 1)
    # Start on the frozen detector, before introducing any correction.
    nn.init.zeros_(last.weight)
    nn.init.zeros_(last.bias)
    opt = torch.optim.AdamW([*first.parameters(), *last.parameters()],
                            lr=config['lr'], weight_decay=config['decay'], foreach=False)
    logits = prior[indices.clamp_min(0)]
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
            residual = z.new_zeros(ix.shape).masked_scatter(valid, z)
            loss = objective(residual, logits.index_select(0, i), valid, target[i], mass[i], config)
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


def check():
    # A different proposal may save a real hit, and a missed hit must
    # receive no gradient when training to preserve existing positives.
    p = torch.tensor([[.1, .0], [-.3, -.1], [.2, -.2], [.1, -.1]], dtype=torch.float64)
    r = torch.zeros_like(p)
    r[0, 0] = -.2
    r.requires_grad_()
    y = torch.tensor([2, 2, 0, 1])
    v = torch.ones_like(p, dtype=torch.bool)
    v[3, 1] = False
    w = torch.ones(4, dtype=p.dtype)
    objective(r, p, v, y, w, arms['mx6_stay']).backward()
    assert r.grad[0, 0] == 0 and r.grad[0, 1] < 0 and not r.grad[1].any()
    assert r.grad[2, 0] > 0 and r.grad[3, 0] > 0 and not r.grad[2:, 1].any()


def main(root, cache, out, names):
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    check()
    assert names and all(name in arms for name in names) and len(names) == len(set(names))
    data = build(root, cache)
    x, prior, ix, target, mass, cols, records = data
    peak = prior[ix.clamp_min(0)].masked_fill(ix < 0, -torch.inf).max(1).values
    passing = torch.bincount(target[peak >= nominal], minlength=3)
    print('training groups above the frozen cutoff', passing.tolist(), flush=True)
    for name in names:
        train(name, data, out)


if __name__ == '__main__':
    main(*map(Path, sys.argv[1:4]), sys.argv[4:] or list(arms))
