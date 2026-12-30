"""Finer operating-point check. Preserve a development gap below the
blind release gate. Only class-specific thresholds and masking terms."""
from pathlib import Path
import sys
from family import params,run
# Weaker competition adjustment on bass/cymbals. Stronger support for
# weak isolated attacks in the presence of confident surrounding drums.
common=[
    (.85,.28,.05,0.,0.,0.,0.),
    (1.25,.4,.4,0.,0.,0.,0.),
    (1.65,.6,.22,0.,0.,0.,0.),
    (1.28,.6,0.,0.,0.,0.,0.),
    (1.4,.3,.22,0.,0.,0.,.32),
    (1.6,.68,0.,0.,0.,0.,0.),
    (1.,.52,.46,0.,0.,0.,0.)]
light=[
    (.85,.2,.24,2.4,0.,0.,0.),
    (1.25,.4,.4,2.4,0.,0.,0.),
    (1.2,.36,.25,3.,0.,0.,0.),
    (1.24,.4,.56,2.8,0.,0.,0.),
    (.95,.4,.3,2.8,0.,0.,.14),
    (1.38,.55,.42,3.3,0.,0.,0.),
    (1.28,.28,.22,2.65,.2,0.,.18)]
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    run(root,cache,sys.argv[5:],sys.argv[3],params(common,light),int(sys.argv[4]))
