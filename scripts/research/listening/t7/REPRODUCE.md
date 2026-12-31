# Reproducing T7

`ROOT` is any empty working folder with about 40 GB free. Audio never enters the
repository. Node 22 and `npm ci` for the detector, Python 3.13 with `torch==2.16.0`
(CPU), `numpy`, `scipy`, `numba`, `soundfile`, `soxr`, `pyarrow` and `mido` for training.
Run the Python tools from `ROOT` with `PYTHONPATH=scripts/research/listening/t7/train`.

## Check the delivered file (about two minutes)

```
node --no-warnings --test scripts/research/listening/t7/t7.test.mjs
CHROMIUM_PATH=/path/to/chrome node --no-warnings scripts/research/listening/t7/bench.mjs \
  scripts/research/listening/t7/t7.bin bench.json
```

The first checks size, digest, refusal of every damaged byte, silence, timing and
repeatability. The second measures time and memory and compares Node with Chromium.

## Data

1. `data/`: `egmd_index.py`, then `egmd_get.py` read only the needed members of the
   public E-GMD archive. The seed fixes the 31/6/6 kit split and the performance list.
2. `data/neg/`: GuitarSet microphone audio (Zenodo 3371780), OpenMIC-2018 and VocalSet
   parquet conversions, then `negbank.py`.
3. CC0 kits from `github.com/sfzinstruments`: `karoryfer.big-rusty-drums`,
   `karoryfer.unruly-drums`, `karoryfer.gogodze-phu-vol-ii`. `scenes.py` holds their path.
4. `data/neuro/x/`: the owner's Sundrift Neurofunk set (archive digest in `sources.json`).
5. `probes.mjs data/probes i 3 train` and `... dev` for the code-only scenes.

`manifest.py ROOT sources.json` lists every item and stops if a performance, kit or
backing item appears in two folds.

## Features

```
scenes.py ROOT feat dev 0 i 3 wave        # i = 0, 1, 2
scenes.py ROOT feat train p i 3           # p = 0..7
neuro.py ROOT feat i 2 ; probe_pack.py data/probes feat train|dev i
LEVEL=song compile.py feat pack-song '*.json'
dev-reference.mjs feat data/probes t6 i 2  # T6 clock and baseline on development
```

`LEVEL=mean|whole|peak` and `TEXTURE=1` / `TEX=tex` build the ablation inputs.
`parity.mjs` compares the NumPy and TypeScript front ends.

## Training, ablations, export

```
wave.py ROOT 2 wave1.json ... wave6.json   # every arm, settings in the files
ablate.py ROOT ablation.json a-full,b-addon,...
settle.py ROOT RUN t7.bin                  # thresholds and the complete file
parity-net.mjs, decode-parity.mjs          # logits and events, Python against TypeScript
```

Seeds are fixed. Floating-point training can still differ between CPU types, so a
retrained file is a new candidate. Export from saved weights is byte-exact.

## Blind run

`freeze.mjs name=file ...`, commit `frozen.json`, then `blind.mjs CONFIG OUT i n` for each
shard and `score.mjs OUT scores.json`. MDB Drums comes from
`github.com/CarlSouthall/MDBDrums`. `scenes.py ROOT blind blind 0 i 3 wave` renders the
E-GMD blind mixtures. A `rehearse` entry in CONFIG runs the same code on development
material and refuses the real MDB folder.

```
tables.mjs scores.json development.json bench.json   # every table in the report
songs.mjs OUT songs.json SUBCLASS_ANNOTATIONS        # per song, where errors land
rescore.py events.json.gz ANNOTATIONS scores.json    # second scorer, exits 0 on a match
filtered.mjs t7.bin filtered.json N13.wav N14.wav    # tone changes, development songs
```

## Drumless recordings

`drumless.mjs AUDIO IDS.json OUT i n` for each shard, then `drumless.mjs OUT drumless.json`,
then `positive.mjs`. The recordings are in MusicNet (Zenodo 5120004): all 39 by Kimiko
Ishizaka, the 16 Museopen string quartets, and the Schubert solo piano items except
1763-1766. `drumless.json` lists every id.

The repository's own tests need Node 24. On Node 22 use
`node --experimental-strip-types --test --experimental-test-isolation=none tests/*.test.ts`,
where one test fails for lack of `Float16Array`, with or without T7.
