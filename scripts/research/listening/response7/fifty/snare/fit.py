"""Fit, simulate quantization, fold normalization and export snare heads."""
import gc
import platform
import resource
import sys
import time
from pathlib import Path

import numpy as np

from examples import examples, feature_sets, here
from lab50 import encode, predict, sha, write

variants = {
    'snPlain': ('raw', (56,), 0., 0.),
    'snFresh': ('raw', (56,), .20, 0.),
    'snDetail': ('independent', (56,), .20, 0.),
    'snContext': ('context', (56, 28), .20, .43),
    'snResidual': ('raw', (56,), 0., 0.),
}


def train(data, positions, spec, out, name):
    # Import Torch only after releasing the mapped panels.
    import torch
    from torch import nn
    from torch.nn import functional as F
    torch.manual_seed(874421)
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    start = time.monotonic()
    x, tags, pairs, manifest = data
    key, hidden, aux, skip = spec
    cols = feature_sets()[key]
    ids = [positions[c] for c in cols]
    # Float32 storage with a double-precision reduction in small chunks.
    arr = np.take(x, ids, axis=1)
    mean = arr.mean(axis=0, dtype='f8').astype('f4')
    arr -= mean
    sq = np.zeros(len(cols))
    for r in range(0, len(arr), 4096):
        sq += np.square(arr[r:r + 4096].astype('f8')).sum(axis=0)
    sd = np.sqrt(sq / len(arr)).clip(.085, 2.).astype('f4')
    arr /= sd
    normalized = torch.from_numpy(arr)
    scale = torch.from_numpy(sd)
    targets = torch.from_numpy(tags[:, :5].copy())
    targets[:, 1] /= targets[:, 1].mean()
    matches = torch.from_numpy(pairs[:, :2].astype('i8'))
    importance = torch.from_numpy(pairs[:, 2].astype('f4'))
    importance /= importance.mean()
    assert targets[matches[:, 0], 0].sum() == 0
    assert targets[matches[:, 1], 0].sum() == len(matches)
    dims = [len(cols), *hidden, 1]
    linear = nn.ModuleList(nn.Linear(m, n) for m, n in zip(dims, dims[1:]))
    # Keep construction and random number streams identical for the ablation.
    task = nn.Linear(hidden[-1], 2)
    params = [*linear.parameters(), *task.parameters()]
    teacher = None
    if name == 'snResidual':
        from teacher import ResidualTeacher
        teacher = ResidualTeacher(x, positions, tags, pairs, hidden[-1])
        params.extend(teacher.decode.parameters())
        print('matched acoustic targets', teacher.details, flush=True)
    opt = torch.optim.AdamW(params, lr=.0048, weight_decay=.025, foreach=False)
    sampler = torch.Generator().manual_seed(938771)

    def quant(w, first):
        # Simulate the encoder on the raw input scale, then restore the
        # training scale. The mean is folded against the rounded weights.
        with torch.no_grad():
            native = w / scale if first else w
            gain = (native.abs().amax(1, keepdim=True) / 127.).clamp(min=1e-10)
            q = torch.round(native / gain).clamp(-127, 127) * gain
            if first:
                q *= scale
        return w + (q - w).detach()

    def infer(ix, training, qat):
        z = normalized.index_select(0, ix)
        if training:
            z = F.dropout(z, p=.038)
        for i, layer in enumerate(linear):
            w = quant(layer.weight, i == 0) if qat else layer.weight
            if i == len(linear) - 1:
                report = task(z) if aux else (z if teacher is not None else None)
                z = F.dropout(z, p=.105) if training else z
                score = F.linear(z, w, layer.bias).flatten()
                score = score + skip * targets[ix, 4]
                return score, report
            z = torch.tanh(F.linear(z, w, layer.bias))

    epochs, batch, paired = 18, 1536, 160
    history = []
    for epoch in range(epochs):
        for g in opt.param_groups:
            g['lr'] = .0048 * (.16 + .84 * np.cos(np.pi * epoch / (2 * epochs)) ** 2)
        order = torch.randperm(len(x), generator=sampler)
        costs = []
        for r in range(0, len(x), batch):
            i = order[r:r + batch]
            ix = torch.randint(len(matches), (paired,), generator=sampler)
            a, b = matches.index_select(0, ix).T
            z, report = infer(torch.cat((i, a, b)), True, epoch >= 11)
            pred, absent, present = z.split((len(i), paired, paired))
            y, w, fresh, tail, _ = targets.index_select(0, i).T
            # A strong positive/negative difference alone need not imply
            # that the control was assigned a low score.
            loss = (w * F.binary_cross_entropy_with_logits(pred, y, reduction='none')).mean()
            delta = F.softplus(1.35 + absent - present)
            bg = F.softplus(absent) + .4 * F.softplus(-present)
            loss += .16 * (importance[ix] * (delta + .65 * bg)).mean()
            if aux:
                center, decay = report[:len(i)].T
                f = F.binary_cross_entropy_with_logits(center, fresh, reduction='none')
                t = F.binary_cross_entropy_with_logits(decay, tail, reduction='none')
                loss += aux * ((1. + 2. * fresh) * f + .6 * (1. + tail) * t).mean()
            if teacher is not None:
                loss += .40 * teacher.loss(report[len(i):], ix)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
            costs.append(float(loss.detach()))
        history.append(float(np.mean(costs)))
        if epoch in (0, 5, 11, 17):
            print(name, epoch + 1, round(history[-1], 5), round(time.monotonic() - start, 1),
                  resource.getrusage(resource.RUSAGE_SELF).ru_maxrss, flush=True)

    layers = []
    for i, layer in enumerate(linear):
        w = layer.weight.detach().numpy().T.copy()
        bias = layer.bias.detach().numpy().copy()
        if not i:
            w /= sd[:, None]
            gain = (np.abs(w).max(0) / np.float32(127.)).clip(min=np.float32(1e-10))
            rounded = np.rint(w / gain).clip(-127, 127) * gain.astype('f8')
            bias -= mean.astype('f8') @ rounded
        layers.append((w, bias))
    net = encode(1, cols, layers, skip)
    assert net['bytes'] <= 11700
    # Check folded scores in the real wire format, before reading development.
    check = np.arange(0, len(x), 67)
    with torch.no_grad():
        ref = infer(torch.from_numpy(check), False, True)[0].numpy()
    got = predict(net, x[check][:, ids], np.full(len(check), .5))
    got += net['skip'] * tags[check, 4]
    deviation = float(np.max(np.abs(got - ref)))
    assert deviation < .00015, deviation
    env = dict(python=platform.python_version(), numpy=np.__version__, torch=str(torch.__version__))
    summary = dict(name=name, digest=net['digest'], bytes=net['bytes'], inputs=manifest,
                   spec=list(spec), epochs=epochs, paired=paired, batch=batch, env=env, loss=history,
                   foldingError=deviation, dataRows=len(x), pairs=len(pairs),
                   code={p.name: sha(p.read_bytes()) for p in (here / 'examples.py', here / 'fit.py',
                                                               here.parent / 'lab50.py')})
    if teacher is not None:
        summary['code']['teacher.py'] = sha((here / 'teacher.py').read_bytes())
        summary['acousticTeacher'] = dict(weight=.40, **teacher.details)
    write(out / (name + '.json'), net)
    write(out / (name + '.training.json'), summary)
    print(name, net['bytes'], net['digest'], 'max-fold-error', deviation, flush=True)


if __name__ == '__main__':
    paths = list(map(Path, sys.argv[1:4]))
    out = Path(sys.argv[4])
    names = sys.argv[5:] or list(variants)
    assert len(set(names)) == len(names) and set(names) <= set(variants)
    assert all(not (out / (name + '.json')).exists() for name in names)
    # A single pass serves all experiments. Keep column order and input
    # strides identical when reproducing an individual fit.
    columns = sorted(set().union(*feature_sets().values()))
    positions = {c: i for i, c in enumerate(columns)}
    data = examples(paths, columns)
    print('sample', data[0].shape, len(data[2]), resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
          flush=True)
    for name in names:
        train(data, positions, variants[name], out, name)
        gc.collect()
