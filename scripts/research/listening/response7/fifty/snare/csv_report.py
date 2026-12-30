"""Reproduce the compact snare-only development probes from a sealed log."""
import csv
import hashlib
import json
import sys
from pathlib import Path


def sealed(file):
    content = file.read_bytes()
    assert hashlib.sha256(content).hexdigest() == Path(str(file) + '.seal').read_text().strip()
    return json.loads(content)


def export(source, output):
    report = sealed(source)
    with output.open('x', newline='') as stream:
        rows = csv.writer(stream, lineterminator='\n')
        rows.writerow(['head', 'binary_bytes', 'point', 'best_at_fp_budget', 'hi', 'rate',
                       'delta_tp', 'delta_fp', 'delta_drumless_fp', 'delta_overlap_tp',
                       'delta_weak_tp', 'delta_dense_tp', 'delta_dense_fp',
                       'delta_full_triple_snare_tp', 'delta_clean_triple_snare_tp',
                       'delta_triple_absent_alarm', 'delta_real_soft_tp', 'delta_scaled_tp',
                       'delta_wire_absent_fp', 'delta_wire_soft_fp', 'delta_wire_scaled_fp'])
        for name, result in report['rows'].items():
            size = 0
            if name != 'lowerCut':
                net = sealed(source.parent / (name + '.json'))
                assert net['digest'] == report['models'][name]
                size = net['bytes']
            counts = result['counts']
            base = counts[0]
            for i, (op, now) in enumerate(zip(report['grid'], counts, strict=True)):
                def delta(k, panels=range(12)):
                    return sum(now[p][k] - base[p][k] for p in panels)
                def wire(g, k):
                    w = result['wire'][g]
                    return w[i][k] - w[0][k]
                best = [k for k, point in result['summary'].items() if point['grid'] == op]
                rows.writerow([name, size, i, '|'.join(best), round(op[0], 7), op[5],
                               delta(2), delta(1) - delta(2), delta(3), delta(5),
                               delta(4, [6]), delta(2, [3]), delta(1, [3]) - delta(2, [3]),
                               delta(6, [10, 11]), delta(8, [10, 11]), delta(7, [10, 11]),
                               wire('soft', 4), wire('scaled', 4),
                               *[wire(v, 1) - wire(v, 2) for v in ('absent', 'soft', 'scaled')]])


if __name__ == '__main__':
    export(*map(Path, sys.argv[1:3]))
