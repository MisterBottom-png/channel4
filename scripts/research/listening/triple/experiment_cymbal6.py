"""Cymbal renewal under two other attacks. Uses the existing INT8 trainer.

The 2 x 2 comparison varies four columns or the matched lottery, never
the number of gradient steps, inference code or suppression. A replay
can train any subset of the four names in a new output directory.
"""
from pathlib import Path
import sys

import numpy as np

from collection6 import cuts, fit, home, sha
from dye6 import add_colour
from learn6 import data, run
from variants6 import standard


# Fixed after inspecting only add-train pairs with and without a tail.
# Keep both posterior and acoustic evidence for snares. 11 and 17 track
# cymbal activity beyond the peak itself. 247 and 255 are excess diffuse
# energy and flux in two upper bands, 93 is the change late in the patch,
# and 225 is inter-band motion at contact.
common = [0, 1, 2, 6, 7, 8, 11, 17, 19, 51, 47, 137, 21, 186, 88, 48, 247, 93, 225, 255]
views = {
    # Cross-band contrast, lower partials and the upper attack shape.
    'slope': common + [177, 130, 66, 112],
    # Substitute late decay, diffuse rise, flux renewal and change in the
    # share of high frequencies from contact to tail.
    'wash': common + [109, 113, 119, 242],
}


def configurations():
    code = {k: sha((home / k).read_bytes()) for k in (
        'experiment_cymbal6.py', 'variants6.py', 'dye6.py', 'screen6.py')}
    for view, columns in views.items():
        assert len(columns) == len(set(columns)) == 24 and max(columns) < 256
        for weighted in (False, True):
            name = 'cx6-' + view + ('-pair' if weighted else '')
            yield name, dict(standard, columns=columns, colour=True,
                featureCode=code['dye6.py'], task=code['screen6.py'],
                experiment=code, weightedPairs=weighted)


class Selected:
    """Keep only the union of columns needed by learn6.inputs in RAM."""
    def __init__(self, x, columns):
        self.ids = {j: i for i, j in enumerate(columns)}
        self.values = x[:, columns].copy(order='F')

    def __getitem__(self, key):
        rows, cols = key
        return self.values[rows, [self.ids[j] for j in cols]]


def reweight(b):
    """Alter only the sampling probability of existing training pairs.

    The no-change and ranking losses use the same draw. Emphasize hard
    3 vs 7 comparisons, especially while a previous cymbal is ringing.
    A fresh strike can obscure the tail label in the 'after' view, so
    always obtain ringing from the *missing* observation. Never add a
    proposal or give the classifier another rendering at inference.
    """
    assert b.training and b.name == 'add-train'
    a, q, k, mask = b.pairs.T
    full = (k == 2) & (mask == 3)
    assert b.y[q[full], 2].all() and not b.y[a[full], 2].any()
    ring = b.ring[a, 2]
    disputed = (b.p[q, 2] < cuts[2]) | (b.p[a, 2] >= .04)
    weight = 1 + full.astype('i8') * (1 + 2 * ring + 2 * disputed)
    return np.repeat(b.pairs, weight, axis=0)


def train(root, cache, out, names):
    configs = dict(configurations())
    if not names or len(set(names)) != len(names) or not set(names) <= configs.keys():
        raise ValueError('Choose distinct experiments from ' + ', '.join(configs))
    for name in names:
        if (out / (name + '-head.json')).exists():
            raise FileExistsError(name)
    bank = data(root, cache)
    assert [b.name for b in bank] == fit and all(b.training for b in bank)
    columns = sorted({k for name in names for k in configs[name]['columns']})
    for b in bank:
        add_colour(root, cache, b)
        b.z = Selected(b.z, columns)
    matched, = (b for b in bank if b.name == 'add-train')
    pairs = matched.pairs
    weighted = reweight(matched)
    print('training pair draws before normalization', len(pairs), len(weighted), flush=True)
    for name in names:
        c = configs[name]
        matched.pairs = weighted if c['weightedPairs'] else pairs
        run(bank, c, out, name)


if __name__ == '__main__':
    train(*map(Path, sys.argv[1:4]), sys.argv[4:])
