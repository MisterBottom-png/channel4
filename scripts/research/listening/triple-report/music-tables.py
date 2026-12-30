"""Transcribe earlier, separately labelled music-study tables into CSV.
Use the published numerical reports. No licensed data or private input audio.
"""
from pathlib import Path
import sys
import csv

base = Path(sys.argv[1])
folder = base / 'scores'


def parse(text):
    blocks = []
    for block in text.split('\n\n'):
        if block.startswith('|'):
            rows = [[x.strip() for x in line.strip().strip('|').split('|')]
                    for line in block.splitlines() if line.startswith('|')]
            assert len(rows) >= 3
            assert all(len(line)==len(rows[0]) for line in rows)
            blocks.append([rows[0], *rows[2:]])
    return blocks


def save(name, lines):
    with (folder / (name + '.csv')).open('w', encoding='utf-8', newline='') as f:
        csv.writer(f, lineterminator='\n').writerows(lines)
    print(name, len(lines)-1)


data = parse((folder / 'MUSIC.md').read_text())
assert len(data)==4
combined = [['category','measure','reference','comparison','change_pp','evidence','reference_kind','comparison_kind']]
for title, rows in zip(['Structure', 'Pitch and riding', 'Pitched instruments', 'Beat and meter'], data, strict=True):
    header = rows[0]
    for metric,a,b,d,evidence in rows[1:]:
        assert abs(float(b.rstrip('%'))-float(a.rstrip('%'))-float(d))<.011
        combined.append([title,metric,a,b,float(d),evidence,header[1],header[2]])
save('music', combined)

blocks = parse((base / 'STRUCTURE.md').read_text())
form = [['evidence','panel','tracks','model','window_s','include_endpoints','precision_pct','recall_pct','f1_pct']]
for lines in blocks:
    if lines[0][0] not in ('Set', 'Path'):
        continue
    for row in lines[1:]:
        if lines[0][0]=='Set':
            if row[0]:
                name,n = row[0].rsplit(', ',1)
            _,model,*metrics = row
            source='Chord features'
        else:
            name,n='Mixed audio',72
            model,*metrics = row
            source='Synthetic'
        assert len(metrics)==4
        for i,cell in enumerate(metrics):
            p,r,f = [float(v) for v in cell.split(' / ')]
            assert abs(2*p*r/(p+r)-f)<.015
            form.append([source,name,int(n),model,(.5,3)[i%2],i>=2,*[f'{s:.2f}%' for s in (p,r,f)]])
assert len(form)==37
save('structure',form)
