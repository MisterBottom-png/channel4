"""Reconstruct the matched no-snare patch and change during training only."""
import numpy as np
import torch
from torch import nn
from torch.nn import functional as F


def pooled(x, positions, refs):
    # Three normalized planes from the shared patch. Preserve its early
    # baseline and decay, but pool the contact over adjacent frames.
    fields = [positions[681 + 104 * k + 13 * t + j] for k in range(3)
              for t in (1, 2, 3, 4, 6) for j in range(1, 11)]
    p = x[refs][:, fields].reshape(len(refs), 3, 5, 10)
    v = np.stack((p[:, :, 0], p[:, :, 1:4].max(2), p[:, :, 4]), axis=2)
    # 188–375, 375–844, 844–2719 and 2719–12094 Hz, approximately.
    edges = [0, 1, 3, 6, 10]
    return np.stack([v[:, :, :, a:b].mean(-1) for a, b in zip(edges, edges[1:])],
                    axis=3).reshape(len(refs), 36)


class ResidualTeacher:
    def __init__(self, x, positions, tags, pairs, width):
        blank, struck = pairs[:, :2].astype(int).T
        # A peak on a different physical event would produce a spurious
        # difference. Keep the ordinary classification and ranking losses
        # for such pairs, but exclude them from acoustic reconstruction.
        delay = np.abs(tags[blank, 10] - tags[struck, 10])
        weight = np.select((delay <= 1, delay == 2), (1., .4), default=0.).astype('f4')
        assert np.count_nonzero(weight) >= 1000
        self.details = dict(withinFiveMs=int(np.count_nonzero(delay <= 1)),
                            withinTenMs=int(np.count_nonzero(weight)), all=len(pairs))
        weight /= weight.mean()
        self.weight = torch.from_numpy(weight)
        a = pooled(x, positions, blank)
        z = pooled(x, positions, struck)
        # Standardize feature *targets* only on matched training data. A
        # fixed zero still means the absent example had no added snare.
        good = weight > 0
        center = a[good].mean(0)
        scale = np.maximum(.09, a[good].std(0))
        spread = np.maximum(.08, np.sqrt(((z[good] - a[good]) ** 2).mean(0)))
        self.masker = torch.from_numpy(((a - center) / scale).clip(-4, 4))
        self.change = torch.from_numpy(((z - a) / spread).clip(-4, 4))
        # Preserve the ordinary model's dropout and sampler streams.
        with torch.random.fork_rng(devices=[]):
            torch.manual_seed(72721)
            self.decode = nn.Linear(width, 72)

    def loss(self, h, sample):
        background, residual = self.decode(h).chunk(2, dim=1)
        base_absent, base_struck = background.chunk(2)
        res_absent, res_struck = residual.chunk(2)
        blank = self.masker.index_select(0, sample)
        shift = self.change.index_select(0, sample)
        def distance(u, v):
            return F.smooth_l1_loss(u, v, reduction='none').mean(1)
        # Both views predict the same underlying masker. Only the struck
        # row should show a nonzero signed spectral change.
        left = distance(base_struck, blank) + .5 * distance(base_absent, blank)
        right = distance(res_struck, shift) + .5 * distance(res_absent, torch.zeros_like(shift))
        return (self.weight[sample] * (left + right) / 3.).mean()
