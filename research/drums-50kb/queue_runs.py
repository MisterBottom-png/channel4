"""Run many trainings, a few at a time. Each line of the jobs file is the arguments of train.py after DATA. Finished lines are skipped.
usage: python queue_runs.py DATA JOBS_FILE WORKERS"""
import sys,subprocess,re,time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
D,J,W=Path(sys.argv[1]),Path(sys.argv[2]),int(sys.argv[3]);L=D/'logs';L.mkdir(exist_ok=True);here=Path(__file__).parent
def go(line):
    n=re.sub(r'[^A-Za-z0-9.=-]+','_',line)[:150]
    if (L/f'{n}.done').exists():return
    try:(L/f'{n}.run').touch(exist_ok=False)      # so two queues never do the same line
    except FileExistsError:return
    t=time.time()
    with open(L/f'{n}.log','w') as f:r=subprocess.run([sys.executable,'train.py',str(D),*line.split()],stdout=f,stderr=f,cwd=here).returncode
    if r==0:(L/f'{n}.done').touch()
    (L/f'{n}.run').unlink(missing_ok=True)
    print(n,'ok' if r==0 else f'FAILED {r}',round(time.time()-t),'s',flush=True)
with ThreadPoolExecutor(W) as ex:list(ex.map(go,[l.strip() for l in J.read_text().split('\n') if l.strip() and l[0]!='#']))
print('queue done',flush=True)
