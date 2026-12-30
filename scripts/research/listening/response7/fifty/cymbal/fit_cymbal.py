"""Cymbal correction ablation for the frozen proposal set.

No development split can enter the fit. Compare the same weighted
classification problem with and without a training-only ranking loss.
"""
import platform
from pathlib import Path
import resource
import sys
import time
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from lab50 import fit, panel, features, sha, write, read, encode, predict, LOCK, triple
from select_cymbal import SUBSET, ACOUSTIC

NAMES = ['c50_audio', 'c50_audio_top', 'c50_context', 'c50_context_top']
CONTEXT = [361 + i for i in [0, 1, 2, 6, 7, 8, 9, 10, 11, 12, 13, 14]]
SEED = 901721
SHAPE = [96, 69, 18, 1]
BATCH = 2048
EPOCHS = 18
BLOCKS = 24


def regions(b, keep):
    """Build eight independent proposal regions per training background."""
    assert b.training and b.name == 'add-train'
    slots = []
    for i, (row, (a, e)) in enumerate(zip(b.rows, b.bounds, strict=True)):
        mask = i % 8
        assert row['mask'] == mask
        assert row['seed'] == b.rows[i - mask]['seed']
        distance = np.abs(b.times[a:e] - row['added'][2]['time'])
        if mask & 4:
            ok = distance < .023
        else:
            ok = (distance <= .0500001) & (b.d[a:e, 2] > .0500001)
        here = np.flatnonzero(ok) + a
        assert (b.y[here, 2] == bool(mask & 4)).all()
        keep[here] = True
        slots.append(here)
    indices = np.full((len(slots), max(map(len, slots))), -1, 'i8')
    for i, ids in enumerate(slots):
        indices[i, :len(ids)] = ids
    return indices.reshape(-1, 8, indices.shape[-1])


def training_data(root, cache, stage, selection):
    assert selection['baseline'] == LOCK
    assert selection['code'] == sha((HERE / 'select_cymbal.py').read_bytes())
    assert list(selection['sources']) == SUBSET
    assert len(set(selection['columns'])) == 96
    assert set(selection['columns']) <= set(ACOUSTIC)
    all_cols = selection['columns'] + CONTEXT
    pieces, manifests = [], {}
    offset = 0
    groups = None
    for j, key in enumerate(fit):
        b = panel(root, cache, stage, key)
        assert b.training and key in fit
        if key in SUBSET:
            assert b.digest == selection['sources'][key]['digest']
        d = b.d[:, 2]
        x = features(b, all_cols)
        # Keep true candidates, neighbors, background attacks and
        # representative silence without inspecting T6 decisions.
        keep = (b.d.min(axis=1) < .040) | (np.random.default_rng(SEED + j).random(b.n) < .17)
        if key == 'add-train':
            idx = regions(b, keep)
            reindex = np.cumsum(keep) - 1 + offset
            groups = np.where(idx >= 0, reindex[idx], -1)
        pos = b.y[:, 2]
        other = b.y[:, :2].any(axis=1)
        nearest = b.one[:, 2]
        ring = b.ring[:, 2]
        scale = {'first': 1., 'broad': 1.35, 'wide': 1., 'tough': 1., 'room': 1.,
                 'silent': .75, 'density': .95, 'stress': .57, 'strings': .75,
                 'contrast': .85, 'wire': .9, 'exchange': .4, 'repeat': .4, 'add': 1.28}
        weight = b.levels * np.float32(scale[key.split('-')[0]])
        weight[pos] *= 1.65
        weight[nearest] *= 1.65
        weight[pos & ~nearest] *= .61
        weight[pos & other] *= 1.28
        weight[b.weak[:, 2]] *= 1.18
        weight[ring] *= 1.22
        weight[(d >= .023) & (d <= .041)] *= .22
        # Distinct eligible background strata for the extra ranking term.
        # Nearby ambiguous proposals do not count as hard negatives.
        strata = np.column_stack([b.nodrum, ring, other]) & (d > .0500001)[:, None]
        manifests[key] = dict(digests=b.digest, size=b.n, kept=int(keep.sum()),
                              hits=int(pos.sum()), near=int(nearest.sum()),
                              strata=strata[keep].sum(axis=0).tolist())
        pieces.append((x[keep], pos[keep].astype('f4'), weight[keep], strata[keep]))
        offset += int(keep.sum())
        print(key, offset, 'RSS KiB', resource.getrusage(resource.RUSAGE_SELF).ru_maxrss, flush=True)
        del x, pos, d, b, ring, nearest, weight, other, keep, strata
    assert groups is not None
    all_x, labels, weight, strata = [np.concatenate(a) for a in zip(*pieces)]
    del pieces
    weight /= weight.mean()
    assert len(labels) == offset and len(groups) == 1120
    assert (labels[groups[groups >= 0]] ==
            np.broadcast_to(np.arange(8)[None, :, None] >= 4, groups.shape)[groups >= 0]).all()
    return all_cols, all_x, labels, weight, strata, groups, manifests


def fit_one(name, data, destination, selection_path):
    import torch
    from torch import nn
    from torch.nn import functional as fn
    from learn6 import simulated

    start = time.monotonic()
    cols, bank, labels, weight, strata, groups, manifests = data
    context = 'context' in name
    rank = name.endswith('_top')
    ids = list(range(84)) + list(range(96, 108) if context else range(84, 96))
    columns = [cols[i] for i in ids]
    assert len(columns) == 96 and (context or not set(columns) & set(CONTEXT))
    torch.manual_seed(SEED)
    draws = torch.Generator().manual_seed(SEED + 99)
    x = torch.from_numpy(np.ascontiguousarray(bank[:, ids]))
    y = torch.from_numpy(labels)
    w = torch.from_numpy(weight)
    # Gain and offset are folded into the first affine map before
    # simulating quantization. No separate normalizer in the export.
    std, mean = torch.std_mean(x, dim=0, unbiased=False)
    gain = std.clamp(.20, 1.).reciprocal()
    nets = nn.ModuleList(nn.Linear(m, n) for m, n in zip(SHAPE, SHAPE[1:]))
    opt = torch.optim.AdamW(nets.parameters(), lr=.0054, weight_decay=.018, foreach=False)
    bins = [torch.from_numpy(np.flatnonzero(view)) for view in strata.T]
    pool = torch.from_numpy(groups)
    n = len(x)
    steps = (n + BATCH - 1) // BATCH
    history = []

    def parameters(quantize):
        a = simulated(nets[0].weight * gain, quantize)
        return [(a, nets[0].bias - a @ mean),
                *[(simulated(layer.weight, quantize), layer.bias) for layer in nets[1:]]]

    def forward(net, f, drop=False):
        for j, layer in enumerate(net):
            f = fn.linear(f, *layer)
            if j < 2:
                f = torch.tanh(f)
                if drop:
                    f = fn.dropout(f, (.085, .045)[j])
        return f.squeeze(-1)

    def omission_loss(net, slot, rivals):
        # Only the strongest actual proposal in each aperture contributes.
        # Missing proposals are masked out, including the mask-0 condition
        # when the mixture has no detectable event.
        valid = slot >= 0
        nonempty = valid.any(2)
        u = torch.cat((slot.flatten().clamp_min(0), rivals.flatten()))
        score = forward(net, x.index_select(0, u))
        a = score[:slot.numel()].reshape_as(slot).masked_fill(~valid, -1e4).amax(2)
        present = a[:, 4:]
        omitted = a[:, :4].amax(1, keepdim=True)
        use = nonempty[:, 4:] & nonempty[:, :4].any(1, keepdim=True)
        count = use.sum().clamp_min(1)
        # First compare all four present masks to the worst omission on
        # the same background. Also expose each group to one sampled
        # block of independent no-drum, decay, and non-cymbal candidates.
        background = score[slot.numel():].reshape(BLOCKS, -1).amax(1, keepdim=True)
        loss = fn.softplus(1.25 + omitted - present)
        loss += .45 * fn.softplus(1.25 + background - present)
        return loss.masked_fill(~use, 0).sum() / count

    for epoch in range(EPOCHS):
        opt.param_groups[0]['lr'] = .0054 * (1. - .92 * (epoch / (EPOCHS - 1))**2)
        order = torch.randperm(n)
        if rank:
            bag = torch.randint(len(groups), (steps, BLOCKS), generator=draws)
            hard = torch.cat([q[torch.randint(len(q), (steps, BLOCKS, 8), generator=draws)]
                              for q in bins], dim=2)
        total = 0.
        for j, rows in enumerate(order.split(BATCH)):
            layers = parameters(epoch * 2 >= EPOCHS)
            est = forward(layers, x.index_select(0, rows), True)
            loss = fn.binary_cross_entropy_with_logits(est, y[rows], weight=w[rows])
            if rank:
                loss += .10 * omission_loss(layers, pool.index_select(0, bag[j]), hard[j])
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
            total += float(loss.detach())
        history.append(total / steps)
        if (epoch + 1) % 3 == 0:
            print(name, epoch + 1, round(history[-1], 6), round(time.monotonic() - start, 2),
                  'RSS KiB', resource.getrusage(resource.RUSAGE_SELF).ru_maxrss, flush=True)

    # Export an unrounded scaled weight and a bias matched to that
    # weight's quantized version, as seen during the QAT epochs.
    with torch.no_grad():
        final = parameters(True)
        matrices = [(v.numpy().T.copy(), bias.numpy().copy())
                    for (v, _), (_, bias) in zip(parameters(False), final)]
        net = encode(2, columns, matrices)
        assert net['bytes'] == 8788
        ref = forward(final, x[:2048]).numpy()
        restored = predict(net, x[:2048].numpy(), np.zeros(len(ref)))
        assert np.max(np.abs(restored - ref)) < .0001
    record = dict(model=net['digest'], baseline=LOCK, name=name, sources=manifests, epochs=EPOCHS,
                  seed=SEED, shape=SHAPE, batch=BATCH, blocks=BLOCKS if rank else 0,
                  total=n, loss=history, valid_windows=(groups >= 0).any(2).sum(0).tolist(),
                  env=dict(torch=str(torch.__version__), python=platform.python_version(), numpy=np.__version__),
                  columns=sha(selection_path.read_bytes()),
                  code={p.name: sha(p.read_bytes()) for p in (Path(__file__), HERE / 'select_cymbal.py',
                        HERE.parent / 'lab50.py', triple / 'collection6.py', triple / 'learn6.py')},
                  layers=[(weight.tolist(), bias.tolist()) for weight, bias in matrices])
    write(destination / (name + '.json'), net)
    write(destination / (name + '-fit.json'), record)
    print(name, net['digest'], net['bytes'], flush=True)


def main(root, cache, stage, selection_path, destination, names):
    assert names and set(names) <= set(NAMES) and len(set(names)) == len(names)
    assert all(not (destination / (name + suffix)).exists()
               for name in names for suffix in ('.json', '-fit.json'))
    data = training_data(root, cache, stage, read(selection_path))
    # Delay importing the trainer until the large panel mappings are gone.
    import torch
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.use_deterministic_algorithms(True)
    for name in names:
        fit_one(name, data, destination, selection_path)


if __name__ == '__main__':
    main(*map(Path, sys.argv[1:6]), sys.argv[6:] or NAMES)
