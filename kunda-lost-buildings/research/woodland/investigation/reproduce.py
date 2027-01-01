"""Re-run the woodland analyses from the archived terrain samples, without network access."""
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
os.chdir(ROOT)
for path in ('results', 'figures'):
    Path(path).mkdir(exist_ok=True)
env = dict(os.environ, OPENBLAS_NUM_THREADS="2", OMP_NUM_THREADS="2", PYTHONDONTWRITEBYTECODE="1")
stages = """
pairs flight_index photo_controls distances measure screen slotbanks earth direction
compare contrast examples registry local alternatives
ramp axis_compare ramp_figure
coast coastcheck section_figure range_check toolse_figure
trough gsection pond oblique
"""
for stage in stages.split():
    print('Running', stage, flush=True)
    subprocess.run([sys.executable, f'scripts/{stage}.py'], check=True, env=env)
subprocess.run([sys.executable, 'field/build.py'], check=True, env=env)
