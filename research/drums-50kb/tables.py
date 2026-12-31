"""Markdown tables for RESULTS.md from results/runs.json. usage: python tables.py"""
import json
from pathlib import Path
import numpy as np
R=json.loads((Path(__file__).parent/'results/runs.json').read_text())
def row(name,run,kind):
    s=R.get(run,{}).get(kind)
    if not s:return
    g=lambda q:np.array([v[q] for v in s.values()]);f=lambda q:f'{g(q).mean():.1f} ({g(q).min():.1f})';n=[v['neuro']['f1'] for v in s.values() if v.get('neuro')]
    print(f"| {name} | {len(s)} | {g('score').mean():.1f} ({g('score').min():.1f}) | {f('drum')} | {f('mix')} | {f('clips')} | {g('fpm').mean():.1f} ({g('fpm').max():.1f}) | {f'{np.mean(n):.1f}' if n else '–'} |{'' if all(v['ok'] for v in s.values()) else ' over a limit'}")
def table(title,rows):
    print(f'\n**{title}**\n\n| | Seeds | Score | drum_only | full_mix | Clips | False hits/min | Neurofunk check |\n| --- | --- | --- | --- | --- | --- | --- | --- |')
    for r in rows:row(*r)
if __name__=='__main__':
    table('Kinds of detector',[('1. T6 plus one specialist per drum, all data','cand-special-all','cv'),('1. the same, MDB songs only','cand-special-mdb','cv'),('1. the same, clips only','cand-special-clips','cv'),('2. 361-84-40-3 network, MDB songs only (your quick trial)','cand-mlp-mdb','cv'),('2. 361-84-40-3 network, all data','cand-mlp-all','cv'),('2. new network, GRU','neuro-gru','cv'),('3. new network, 1 s of past','neuro-tcn10','cv')])
    table('Training data, GRU network',[('Clips only','clips-gru','pre'),('Music only (no clips)','music-gru','cv'),('MDB songs only','mdb-gru','cv'),('Both','all-gru','cv'),('Both + real drummers','real-gru','cv'),('Both + real drummers + neurofunk','neuro-gru','cv'),('+ more kits and toms','kits-gru','cv'),('+ high-tuned kicks, more clips','kits2-gru','cv')])
    table('The same for the 1 s network',[('Both','all-tcn10','cv'),('Both + real drummers','real-tcn10','cv'),('Both + real drummers + neurofunk','neuro-tcn10','cv'),('+ more kits and toms','kits-tcn10','cv'),('+ high-tuned kicks, more clips','kits2-tcn10','cv')])
    table('Sound from before the hit (no MDB songs in training)',[('0.3 s','all-tcn03','pre'),('0.6 s','all-tcn06','pre'),('1.0 s','all-tcn10','pre'),('GRU, no fixed limit','all-gru','pre')])
    table('Longer training',[(k,k,'cv') for k in R if k.startswith(('long','teach'))])
