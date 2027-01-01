"""Compress previously acquired records for offline study. Requires ImageMagick."""
import csv
import hashlib
import json
from pathlib import Path
import subprocess
import sys

repo = Path(__file__).resolve().parents[1]
museum = Path(sys.argv[1])
woods = Path(sys.argv[2])
output = repo/'public/img/archive'
output.mkdir(exist_ok=True)
credits = {}
with (repo/'research/museum.csv').open() as f:
    for row in csv.DictReader(f):
        src = museum/(row['key']+'.jpg')
        if hashlib.sha256(src.read_bytes()).hexdigest() != row['sha256']:
            raise ValueError(f'Confirm source and licence for {src}')
        credits[row['key']] = [row[k] for k in ('title','ref','holder','author','catalogue')]
        subprocess.run(['convert',str(src),'-strip','-quality','88',str(output/(row['key']+'.webp'))],check=True)
(repo/'public/js/museum.js').write_text('// Generated from research/museum.csv. The museum photographs are CC BY 4.0.\nexport const MUSEUM = '+json.dumps(credits,ensure_ascii=False,indent=2)+';\n')

# Longer research documents remain available through the cited catalogues.
exhibits = {
    'diary':'sources/k944.jpg',
    'orders':'investigation/figures/Kunda-orders.jpg',
    'flight':'investigation/figures/Kunda-flight-gaps.jpg',
    'railway':'investigation/figures/Kunda-railway-1944.jpg',
    'hollows':'investigation/figures/Kunda-16-hollows-2021.jpg',
    'comparison':'investigation/figures/Kunda-comparison.jpg',
    'directions':'investigation/figures/Kunda-bank-directions.jpg',
    'profiles':'investigation/figures/Kunda-sloping-cuts.jpg',
    'wire':'investigation/documents/2624-0598-3300.jpg',
    'patch':'investigation/figures/Kunda-G-1951-1959.jpg',
    'sight':'investigation/figures/Kunda-to-sea.jpg',
}
for key,filename in exhibits.items():
    limit = '1820x2050>' if key in ['diary','wire'] else '1360x1600>'
    subprocess.run(['convert',str(woods/filename),'-resize',limit,'-strip','-quality','78',str(output/(key+'.webp'))],check=True)
