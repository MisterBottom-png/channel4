# Larger-budget correction heads

Use one single-output MLP per drum. Each head chooses a list of unique columns (1 to 512) from 996 shared features, one or two tanh hidden layers of 1–192 units each, then a scalar linear logit. Include an optional scalar fixed skip on the ±14 clipped T6 log odds as in learn6.py. Budget the two bytes per column, matrix sizes plus eight per unit including the output unit, plus eight for header/skip. No input normalization outside the listed features. Fold optional training normalization directly into weights and biases **before** quantization and evaluation. No new runtime scalers.

```python
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from lab50 import fit,dev,panel,features,encode,predict,write,read,sha,cuts
# root=Path('../sundrift-eval/lab/triple'), cache=Path('/dev/shm/sundrift-drums-q4-10cb92e/triple')
# stage=cache.parent/'fifty-research'. These three paths are args to research scripts.
b=panel(root,cache,stage,key) # annotated collection6.Panel. b.p is now T6. b.z[:,:19] also uses T6.
x=features(b,columns) # arbitrary ordered list of column numbers, returns float32 (b.n,m)
# b.bounds, b.frames, b.times, b.rows, b.d, b.pairs, b.weak and b.y as defined in collection6.
# For dev, b.strength plus b.rows, b.bounds, b.times, b.frames etc and measure6.Score(b,k) available.
net=encode(k,columns,layers,skip)
# layers is [(W,bias),...] numpy float32. W shape in×out, bias shape out. Final W and bias shapes (h,1),(1,).
q=predict(net,x,b.p[:,k]) # binary64 vector, includes float32 skip * logit(p), same logit as learn6
write(folder/'example.json',net) # write once with SHA seal
```

| Range inclusive | Features |
|---|---|
|0–360|raw quiet/fields.ts b.x|
|361–552|b.z, original triple/bands.ts and local() using T6 probabilities for first 19 columns|
|553–616|triple/low-pitch.ts b.low|
|617–680|triple/colour.ts b.colour|
|681–992|ghost/patch.ts normalized in each consecutive 104-value plane, 2 × m / (m + plane mean + 1e-8) − 1|
|993–995|original T6 probabilities b.p, rounded to float32 for network input only|

Send at least one reproducible leader in this format with its training command. Keep the final activation linear. You may send more than one if the differences are interesting. My central calibration will choose how to act on your output. For development, please explore ranking quality relative to T6, no need to redo the entire grid. Use the triple/measure6.py Score interface with original cuts and gate semantics, and use ±0.01 protected positives by default. The prior logit in the net should only describe your training design. No runtime labels, paths, or per-song persistent state. Use only internal training folds to mine negatives and calculate normalization. No reserved data.
