"""Reproduce the public, training-only rank table from the sealed run."""
from pathlib import Path
import csv
import hashlib
import json
import sys


def load(path):
    raw = path.read_bytes()
    assert hashlib.sha256(raw).hexdigest() == Path(str(path)+'.seal').read_text().strip()
    return json.loads(raw)


def main(folder):
    run = load(folder/'training.json')
    assert run['code'] == hashlib.sha256(Path(__file__).with_name('guard.py').read_bytes()).hexdigest()
    writer = csv.writer(sys.stdout, lineterminator='\n')
    writer.writerow(['phase', 'model', 'training_panel', 'genuine', 'coincident', 'bass_errors',
                     'auc', 'coincident_auc', 'ahead_0', 'ahead_1', 'ahead_5', 'ahead_10'])
    def emit(stage, arm, scope, row):
        writer.writerow([stage, arm, scope, row['real'], row['coincident'], row['errors'],
                         round(row['auc'], 7), round(row['simultaneousAUC'], 7), *row['ahead']])
    for name, result in run['check'].items():
        for key, row in result.items():
            emit('internal', name, key, row)
    for name, result in run['final'].items():
        emit('refit_in_sample', name, 'all', result['training'])


if __name__ == '__main__':
    main(Path(sys.argv[1]))
