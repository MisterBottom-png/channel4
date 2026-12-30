"""Emit aggregate measurements only. No raw clip IDs, paths, or examples."""
import csv
import hashlib
import json
from pathlib import Path
import sys


def sealed(path):
    raw = path.read_bytes()
    assert hashlib.sha256(raw).hexdigest() == Path(str(path)+'.seal').read_text().strip()
    return json.loads(raw)


def rows(folder):
    scores = sealed(folder/'kick50-scores.json')
    stress = scores['panelOrder'].index('stress-dev')
    for arm, digest in scores['models'].items():
        stats = sealed(folder/f'kick50-{arm}-fit.json')
        assert stats['model'] == digest
        for model, z in [('T6', stats['prior']), (arm, stats['training'])]:
            if model == 'T6' and arm != 'source':
                continue
            yield dict(kind='train', model=model, pairs=stats['pairs'],
                       higher=round(stats['pairs']*z['pairedHigher']),
                       pair_gap=z['pairedGapMedian'], auc=z['acceptedBassAUC'],
                       coincident_auc=z['acceptedCoincidentAUC'])
    for model, r in scores['ranks'].items():
        yield dict(kind='rank', model=model, window_ms=50, cutoff=.51,
                   stress_hits=r['real'], stress_with_bass=r['near'],
                   stress_bass_fp=r['wrong'], auc=r['auc'], coincident_auc=r['coincident'],
                   low_stress=r['minReal'], low_all=r['minAcrossAll'],
                   below_stress=r['belowStress'], below_all=r['belowAll'])
    for arm, table in scores['tables'].items():
        summary = scores['summary'][arm]
        for j, op in enumerate(scores['operations']):
            if j == 0 and arm != 'source':
                continue
            for wi, window in enumerate(scores['windows']):
                for ci, cutoff in enumerate(scores['cuts']):
                    rows = [p[wi][ci][j] for p in table]
                    base = [p[wi][ci][0] for p in table]
                    total = list(map(sum, zip(*rows)))
                    prior = list(map(sum, zip(*base)))
                    good = sum(all(a[k] >= b[k] for k in (2, 5, 6, 8)) and
                               all(a[k] <= b[k] for k in (3, 7)) and
                               a[1]-a[2]-a[3] <= b[1]-b[2]-b[3]
                               for a, b in zip(rows, base, strict=True))
                    metrics = dict(kind='probe', model=arm if j else 'T6', probe=j,
                                   window_ms=window, cutoff=round(cutoff, 2),
                                   offset=op[2], slope=op[3], refs=total[0], calls=total[1],
                                   hits=total[2], empty_fp=total[3],
                                   active_fp=total[1]-total[2]-total[3],
                                   overlap_hits=total[5], triple_hits=total[6],
                                   absent=total[7], clean=total[8], bass_fp=total[9],
                                   stress_hits=rows[stress][2], stress_bass_fp=rows[stress][9],
                                   hit_delta=total[2]-prior[2],
                                   fp_delta=total[1]-total[2]-prior[1]+prior[2],
                                   panels_pass=good, protected=int(j in summary['protected']))
                    if ci == 1:
                        per = [p[wi][j] for p in scores['identities'][arm]]
                        keys = ['lost', 'gained', 'new_fp', 'removed_fp', 'new_empty', 'removed_empty']
                        metrics.update(zip(keys, map(sum, zip(*per)), strict=True))
                        metrics.update(zip(['stress_'+k for k in keys], per[stress], strict=True))
                        metrics['identities_pass'] = int(j in summary['identity'])
                    yield metrics


def main(folder):
    measurements = list(rows(folder))
    assert len(measurements) == 5+13+33*2*3
    keys = list(dict.fromkeys(k for row in reversed(measurements) for k in row))
    test = sealed(folder/'kick50-anchors.json')
    for label, totals in zip(test['rows'], test['support'], strict=True):
        counts = dict(zip(test['supportKeys'], totals, strict=True))
        measurements.append(dict(kind='train_support', model=label, **counts))
    measurements.append(dict(kind='train_anchors', model='distant',
                             **dict(zip(test['anchorKeys'], test['anchors'], strict=True))))
    for label, values in (test['comparison'] or {}).items():
        measurements.append(dict(kind='train_contrast', model=label, **values))
    keys = list(dict.fromkeys(keys+[k for row in measurements for k in row]))
    writer = csv.DictWriter(sys.stdout, fieldnames=keys, lineterminator='\n')
    writer.writeheader()
    for row in measurements:
        writer.writerow({k: round(v, 8) if isinstance(v, float) else v for k, v in row.items()})


if __name__ == '__main__':
    main(Path(sys.argv[1]))
