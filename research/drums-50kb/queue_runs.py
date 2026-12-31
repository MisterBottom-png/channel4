"""Run many trainings, a few at a time. Each line of the jobs file is the arguments of train.py after DATA (or "cand.py ..." for a T6-based run).
The file is read again before every job, so lines can be added or moved while it runs. Finished lines are skipped.
usage: python queue_runs.py DATA JOBS_FILE WORKERS"""
import sys,subprocess,re,time
from pathlib import Path
from threading import Thread
D,J,W=Path(sys.argv[1]),Path(sys.argv[2]),int(sys.argv[3]);L=D/'logs';L.mkdir(exist_ok=True);here=Path(__file__).parent
def claim():
    for l in J.read_text().split('\n'):
        l=l.strip()
        if not l or l[0]=='#':continue
        n=re.sub(r'[^A-Za-z0-9.=-]+','_',l)[:150]
        if (L/f'{n}.done').exists() or (L/f'{n}.fail').exists():continue
        try:(L/f'{n}.run').touch(exist_ok=False);return l,n
        except FileExistsError:continue
def work():
    while 1:
        c=claim()
        if not c:time.sleep(20);continue
        l,n=c;t=time.time();a=l.split();cmd=[a[0],str(D),*a[1:]] if a[0].endswith('.py') else ['train.py',str(D),*a]
        with open(L/f'{n}.log','w') as f:r=subprocess.run([sys.executable,*cmd],stdout=f,stderr=f,cwd=here).returncode
        (L/f"{n}.{'done' if r==0 else 'fail'}").touch();(L/f'{n}.run').unlink(missing_ok=True);print(n,'ok' if r==0 else f'FAILED {r}',round(time.time()-t),'s',flush=True)
for _ in range(W):Thread(target=work).start()
