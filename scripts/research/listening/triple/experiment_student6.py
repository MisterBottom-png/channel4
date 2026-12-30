"""Transfer two independent training outputs to a single 24 x 24 x 2 head.

Continue each source's float weights twice. Match the examples, shuffles,
paired comparisons, optimizer and dropout. Only the extra loss differs.
No reference to a development panel or operating point enters the fit.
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
from dye6 import add_colour
from experiment_cymbal6 import Selected
from learn6 import data, inputs, layers, quantized, simulated
from variants6 import standard


# Pin the complete source records, including their float initializations.
# Teacher order follows the two independent outputs, snare then cymbal.
teachers = {
    'sx6buzz': '36a32c7b8ca101ccdc391e23c815f9ef08efd1ca52299c011791123ff284bb46',
    'cx6-slope': '11d816c29cb096f530cb5903d2714c64c671cd8f5df2fd4c66fab45397b1569b',
}
arms = {'tx6_' + start + '_' + kind: (index, coefficient)
        for index, start in enumerate(('snare', 'cymbal'))
        for kind, coefficient in (('labels', 0.), ('student', .7))}


def sources(folder):
    models = []
    for name, digest in teachers.items():
        path = folder / (name + '-head.json')
        model = read(path)
        assert sha(path.read_bytes()) == digest and model['name'] == name
        assert model['lock'] == locked and list(model['inputs']) == fit
        c = model['config']
        assert all(c[k] == v for k, v in standard.items() if k != 'columns')
        assert len(set(c['columns'])) == len(c['columns']) == 24 and not c['skip']
        for k, d in {**model['code'], **c.get('experiment', {})}.items():
            assert sha((home / k).read_bytes()) == d
        raw = base64.b64decode(model['int8'])
        assert len(raw) == model['bytes'] == 832 and sha(raw) == model['payload']
        models.append(model)
    return models


def projection(x, model, j):
    """Evaluate the one assigned output with the fitted INT8 scales."""
    (a, bias), (b, offset) = layers(model['config'], base64.b64decode(model['int8']))
    value = np.tanh(x.numpy().astype('f8') @ a + bias) @ b[:, j] + offset[j]
    return torch.from_numpy(value.astype('f4'))


def examples(root, cache, models):
    # One call to inputs ensures identical row selection for both teachers,
    # including low-probability negatives and both halves of a comparison.
    bank = data(root, cache)
    assert all(b.training for b in bank) and [b.name for b in bank] == fit
    columns = sorted({i for model in models for i in model['config']['columns']})
    for b in bank:
        add_colour(root, cache, b)
        b.z = Selected(b.z, columns)
    x, _, y, weight, _, pairs, summary = inputs(bank, dict(standard, columns=columns))
    views = []
    for model in models:
        c = model['config']
        assert len(x) == model['rows'] and len(pairs) == model['paired']
        for name, row in summary.items():
            source = row['source'].copy()
            if not c.get('colour'):
                del source['colour']
            assert dict(row, source=source) == model['inputs'][name]
        views.append(x[:, [columns.index(i) for i in c['columns']]].contiguous())
    target = torch.stack([projection(views[j], m, j) for j, m in enumerate(models)], 1)
    assert torch.isfinite(target).all()
    return views, target, y, weight, pairs, summary


def layer(spec):
    matrix, bias = spec
    net = nn.Linear(len(matrix), len(bias))
    with torch.no_grad():
        net.weight.copy_(torch.tensor(matrix).T)
        net.bias.copy_(torch.tensor(bias))
    return net


def train(out, name, models, rows):
    index, strength = arms[name]
    src = models[index]
    views, target, y, weight, pairs, summary = rows
    x = views[index]
    c = dict(standard, columns=src['config']['columns'], epochs=6, seed=916702,
             lr=.0016, aux=0., temperature=2., distillation=strength,
             initial=src['name'], teachers=teachers, quantizeEveryEpoch=True)
    if src['config'].get('colour'):
        for key in ('colour', 'featureCode', 'task'):
            c[key] = src['config'][key]
    torch.manual_seed(c['seed'])
    first, final = map(layer, src['float'])
    optimizer = torch.optim.AdamW([*first.parameters(), *final.parameters()],
        lr=c['lr'], weight_decay=c['decay'], foreach=False)
    temperature = c['temperature']
    if strength:
        soft = torch.sigmoid(target / temperature)
    steps = (len(x) + c['batch'] - 1) // c['batch']
    pos = torch.arange(96)
    channels = torch.arange(2)[None, :]
    total = 0.
    for epoch in range(c['epochs']):
        optimizer.param_groups[0]['lr'] = c['lr'] * (1 - .8 * (epoch / c['epochs']) ** 2)
        sequence = torch.randperm(len(x))
        draws = torch.randint(len(pairs), (steps, 96))
        for i, p in zip(sequence.split(c['batch']), draws, strict=True):
            a, b, k, _ = pairs[p].T
            features = x.index_select(0, torch.cat([i, a, b]))
            hidden = torch.tanh(fn.linear(features, simulated(first.weight, True), first.bias))
            w = simulated(final.weight, True)
            pred = fn.linear(fn.dropout(hidden, c['dropout']), w, final.bias)
            cost = fn.binary_cross_entropy_with_logits(pred[:len(i)], y[i], reduction='none')
            loss = (weight[i] * cost).mean()
            before, after = pred[len(i):].chunk(2)
            loss += c['rank'] * fn.softplus(1.3 - (after - before)[pos, k]).mean()
            absent = (y[a] == 0) & (y[b] == 0) & (channels != k[:, None])
            move = (fn.relu(torch.sigmoid(after) - torch.sigmoid(before) - .03) * absent).mean()
            loss += c['stable'] * (fn.softplus(before[pos, k]).mean() + 1.6 * move)
            if strength:
                # Compare undropped predictions. Independent sigmoid targets
                # can both be active, including at a single proposal.
                logits = fn.linear(hidden[:len(i)], w, final.bias)
                transfer = fn.binary_cross_entropy_with_logits(logits / temperature, soft[i],
                                                                reduction='none')
                loss += strength * temperature ** 2 * (weight[i] * transfer).mean()
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            optimizer.step()
            total += float(loss.detach())

    params = [(v.weight.detach().numpy().T.copy(), v.bias.detach().numpy().copy())
              for v in (first, final)]
    raw = quantized(params)
    assert len(raw) == 832
    code = ['experiment_student6.py', 'experiment_cymbal6.py', 'experiment_snare6.py',
            'learn6.py', 'collection6.py', 'dye6.py', 'screen6.py', 'variants6.py']
    model = dict(name=name, config=c, lock=locked, inputs=summary, paired=len(pairs), rows=len(x),
        loss=total / (steps * c['epochs']),
        code={f: sha((home / f).read_bytes()) for f in code},
        env=dict(numpy=np.__version__, torch=str(torch.__version__), python=platform.python_version(),
                 threads=torch.get_num_threads()),
        float=[(w.tolist(), b.tolist()) for w, b in params],
        int8=base64.b64encode(raw).decode(), payload=sha(raw), bytes=len(raw))
    # Training diagnostics only. The label controls receive no soft loss.
    model['teacherMAE'] = [float((projection(x, model, j) - target[:, j]).abs().mean())
                           for j in range(2)]
    store(out / (name + '-head.json'), model)
    print(name, len(x), len(pairs), model['teacherMAE'], model['payload'], flush=True)


def main(root, cache, out, initial, names):
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    if not names or len(set(names)) != len(names) or not set(names) <= arms.keys():
        raise ValueError('Choose distinct fits from ' + ', '.join(arms))
    for name in names:
        if (out / (name + '-head.json')).exists():
            raise FileExistsError(name)
    models = sources(initial)
    rows = examples(root, cache, models)
    for name in names:
        train(out, name, models, rows)


if __name__ == '__main__':
    main(*map(Path, sys.argv[1:5]), sys.argv[5:] or list(arms))
