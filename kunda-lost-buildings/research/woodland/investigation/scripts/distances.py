"""Straight-line distances to three approximate historical reference points in L-EST97."""
import csv
from math import hypot
from pathlib import Path

study = Path(__file__).resolve().parents[1]
anchors = {'Rohnamägi': (637920, 6601710), 'Toolse castle': (639643.34, 6602246.77),
           'Cooperage': (643243, 6598520)}
with (study / 'data/centres.csv').open() as f:
    sites = list(csv.DictReader(f))
with (study / 'results/distances.csv').open('w', newline='') as f:
    writer = csv.writer(f)
    writer.writerow(['id', 'anchor', 'E', 'N', 'distance_m'])
    for name, (e, n) in anchors.items():
        for point in sites:
            d = hypot(float(point['easting']) - e, float(point['northing']) - n)
            writer.writerow([point['id'], name, e, n, round(d, 2)])
