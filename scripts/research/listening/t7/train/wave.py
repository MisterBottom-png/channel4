"""Run a registered list of arms, some at a time, and calibrate each.
usage: wave.py ROOT PARALLEL FILE.json     FILE: {name: overrides}"""
import sys,os,json,subprocess
from concurrent.futures import ThreadPoolExecutor
root,n,f=sys.argv[1:4];here=os.path.dirname(os.path.abspath(__file__));env=dict(os.environ,OMP_NUM_THREADS='1');os.makedirs(root+'/logs',exist_ok=True)
def one(q):
    name,a=q
    with open(f'{root}/logs/{name}.log','w') as o:
        r=subprocess.run([sys.executable,here+'/fit.py',root,name,json.dumps(a)],stdout=o,stderr=2,env=env).returncode
    if r:return name,'training failed'
    p=subprocess.run([sys.executable,here+'/choose.py',root,name],capture_output=True,text=True,env=env);open(f'{root}/logs/{name}.dev','w').write(p.stdout+p.stderr);return name,p.stdout or p.stderr[-800:]
with ThreadPoolExecutor(int(n)) as p:
    for name,s in p.map(one,json.load(open(f)).items()):print(s,flush=True)
