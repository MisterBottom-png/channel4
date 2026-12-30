"""Pipe 'node .../corrupt.mjs --check' into a research-only mir_eval 0.8.2 environment."""
import json,sys,numpy as np,mir_eval
assert mir_eval.__version__=='0.8.2'
test=json.load(sys.stdin)
g=np.array(test['grid'])
for k,x in test['changes'].items():
    row=test['rows'][k]
    ref=mir_eval.beat.continuity(g,np.array(x))
    np.testing.assert_allclose(ref,[row[m] for m in ['CMLc','CMLt','AMLc','AMLt']],atol=1e-6)
    assert abs(mir_eval.beat.f_measure(g,np.array(x))-row['standard']['f1'])<1e-6
print('F1 and continuity verified against mir_eval 0.8.2 on',len(test['changes']),'cases.')
