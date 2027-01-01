"""Run from anywhere. Writes only to a separate replay folder."""
from pathlib import Path
import subprocess as sp
import sys,csv,os,math
base=Path(__file__).resolve().parent
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['OMP_NUM_THREADS']='1'
os.environ['PYTHONDONTWRITEBYTECODE']='1'
wd=base/'replay';wd.mkdir(exist_ok=True)
for mod in 'early_and_forest geom gaps tracks walls sensitivity controls counts'.split():
 print('Checking',mod,flush=True)
 with open(wd/(mod+'.log'),'w') as log:
  sp.run([sys.executable,str(base/'analysis'/(mod+'.py'))],cwd=wd,stdout=log,check=True)
def same(a,b):
 if a==b:return True
 try:return math.isclose(float(a),float(b),rel_tol=0.0001,abs_tol=0.0001)
 except ValueError:return False
for path in sorted(wd.glob('*.csv')):
 ref=base/'results'/path.name
 if not ref.is_file():continue
 a=list(csv.reader(open(path)));b=list(csv.reader(open(ref)))
 assert len(a)==len(b),path
 for i,(aa,bb) in enumerate(zip(a,b)):
  assert len(aa)==len(bb) and all(same(av,bv) for av,bv in zip(aa,bb)),(path.name,i,aa,bb)
 print('OK',path.name,len(a)-1,'rows')
