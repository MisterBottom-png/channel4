"""Rebuild from the prepared ground points and 0.5 m local relief patches. No networking."""
from pathlib import Path
import subprocess,sys,os
os.chdir(Path(__file__).resolve().parent)
env=dict(os.environ,OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='1')
for step in ['common','terrain','robust','thinning2','stretch','verify','card2','makepage']:
 print(step,flush=True)
 subprocess.run([sys.executable,step+'.py'],check=True,env=env)
