"""Choose the 8 locked MDB songs. Fixed seed, run once, before any training.
Seed 20260850 was written here before the draw was looked at. usage: python lock.py DATA"""
import json,sys,random
from pathlib import Path
from score import songs
SEED=20260850
if __name__=='__main__':
    s=songs(sys.argv[1]);assert len(s)==23
    pick=sorted(random.Random(SEED).sample(s,8))
    out=dict(seed=SEED,locked=pick,dev=[x for x in s if x not in pick])
    f=Path(__file__).with_name('locked-songs.json')
    if f.exists():assert json.loads(f.read_text())==out,'the lock must not change'
    else:f.write_text(json.dumps(out,indent=1)+'\n')
    print(json.dumps(out))
