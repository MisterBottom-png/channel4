"""Training of the small dense networks (PyTorch), with INT8 weights simulated during training."""
from __future__ import annotations
import numpy as np
import torch
import torch.nn as nn


def gain_codes(sd):
    """Per-input gain 2 ** (code / 8) close to 1 / sd, code in int8."""
    return np.clip(np.rint(8 * np.log2(1.0 / np.maximum(sd, 0.02))), -127, 127).astype(np.int8)


def shift_codes(mu):
    return np.clip(np.rint(32 * mu), -127, 127).astype(np.int8)


class Quant(torch.autograd.Function):
    @staticmethod
    def forward(ctx, w):
        s = w.abs().amax(dim=1, keepdim=True).clamp_min(1e-10) / 127      # one scale per output unit
        return torch.round(w / s).clamp(-127, 127) * s

    @staticmethod
    def backward(ctx, g):
        return g


class Net(nn.Module):
    """One or several small dense networks side by side. `nets` = list of size lists (inputs, hidden..., outputs);
    the outputs, put side by side, are the three drum logits."""

    def __init__(self, nets, relu=False, skip=False):
        super().__init__()
        self.subs = nn.ModuleList(nn.ModuleList(nn.Linear(a, b) for a, b in zip(sizes[:-1], sizes[1:])) for sizes in nets)
        self.relu = relu
        self.qat = False
        self.skip = nn.Parameter(torch.ones(3)) if skip else None

    def skip_value(self):
        return torch.round(self.skip * 32).clamp(-127, 127) / 32 if self.qat else self.skip

    def forward(self, x, l=None):
        outs = []
        for lins in self.subs:
            h = x
            for n, lin in enumerate(lins):
                w = Quant.apply(lin.weight) if self.qat else lin.weight
                h = nn.functional.linear(h, w, lin.bias)
                if n < len(lins) - 1:
                    h = torch.relu(h) if self.relu else torch.tanh(h)
            outs.append(h)
        h = torch.cat(outs, dim=1) if len(outs) > 1 else outs[0]
        if self.skip is not None:
            h = h + l * self.skip_value()
        return h

    def export(self):
        """INT8 layers exactly as the file stores them: per net a list of (q [in,out], scale [out], bias [out])."""
        nets = []
        for lins in self.subs:
            out = []
            for lin in lins:
                w = lin.weight.detach().double().numpy()                    # [out, in]
                s = (np.maximum(np.abs(w).max(axis=1), 1e-10) / 127).astype(np.float32)
                q = np.clip(np.rint(w / s[:, None].astype(np.float64)), -127, 127).astype(np.int8)
                out.append((np.ascontiguousarray(q.T), s, lin.bias.detach().numpy().astype(np.float32)))
            nets.append(out)
        return nets


def train(X, Y, prob, nets, *, shift, gain, skip_cols=None, relu=False, epochs=30, epoch_rows=200000, batch=512,
          lr=2e-3, wd=1e-4, pos_weight=(2.0, 2.0, 2.0), seed=1, threads=1, log=None):
    """nets: list of size lists (see Net). X: array-like [n, d] (float16 memmap is fine), raw inputs. Y: int8 [n, 3] (1, 0, -1 = ignore).
    prob: sampling probability per row (sums to 1). shift, gain: float arrays [d]; the net sees (x - shift) * gain,
    exactly what the model file does. skip_cols: the 3 input columns holding T6 log-odds / 14 (or None).
    Each epoch draws epoch_rows rows. The second half of training rounds the weights to INT8 in the forward pass."""
    torch.manual_seed(seed)
    torch.set_num_threads(threads)
    rng = np.random.default_rng(seed)
    net = Net(nets, relu=relu, skip=skip_cols is not None)
    opt = torch.optim.AdamW(net.parameters(), lr=lr, weight_decay=wd)
    per_epoch = (epoch_rows + batch - 1) // batch
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=lr, total_steps=epochs * per_epoch, pct_start=0.15)
    sh = torch.from_numpy(np.asarray(shift, dtype=np.float32))
    ga = torch.from_numpy(np.asarray(gain, dtype=np.float32))
    pw = torch.tensor(pos_weight, dtype=torch.float32)
    cdf = np.cumsum(prob)
    cdf /= cdf[-1]
    for ep in range(epochs):
        net.qat = ep * 2 >= epochs
        rows = np.searchsorted(cdf, rng.random(per_epoch * batch))
        rows = np.minimum(rows, len(cdf) - 1)
        tot = 0.0
        for a in range(0, len(rows), batch):
            idx = np.sort(rows[a:a + batch])
            raw = torch.from_numpy(np.asarray(X[idx], dtype=np.float32))
            x = (raw - sh) * ga
            y = torch.from_numpy(np.asarray(Y[idx], dtype=np.float32))
            l = raw[:, skip_cols] * 14 if skip_cols is not None else None
            out = net(x, l)
            mask = (y >= 0).float()
            t = y.clamp_min(0)
            loss = nn.functional.binary_cross_entropy_with_logits(out, t, weight=mask * (1 + (pw - 1) * t), reduction="sum") / mask.sum().clamp_min(1)
            opt.zero_grad()
            loss.backward()
            opt.step()
            sched.step()
            tot += float(loss.detach())
        if log:
            log(f"epoch {ep + 1}/{epochs} loss {tot / per_epoch:.4f}")
    net.qat = True
    return net
