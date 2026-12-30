"""Run ADTOF (github.com/xavriley/ADTOF-pytorch, default cutoffs) on every item of a manifest.

ADTOF classes: 35 kick, 38 snare, 47 tom, 42 hi-hat, 49 cymbal/ride. Hi-hat and cymbal are merged into
'cymbal' (hits closer than 30 ms count once). Toms are dropped. Results are saved as one JSON per manifest:
/home/user/drums-data/cache/adtof/<manifest name>.json = {item id: {kick: [...], snare: [...], cymbal: [...]}}.
Items made of one unchanged file are read by ADTOF itself; mixes are first rendered to a temporary wav.
Usage: PYTHONPATH=. python run_adtof.py MANIFEST_NAME [MANIFEST_NAME ...]
"""
import json, os, sys, time
from pathlib import Path
import numpy as np
import soundfile as sf
import torch
from adtof_pytorch import (calculate_n_bins, create_frame_rnn_model, load_audio_for_model,
                           load_pytorch_weights, PeakPicker, FRAME_RNN_THRESHOLDS, LABELS_5,
                           get_default_weights_path)
from d50.audio import load_item
from d50.data import manifest
from d50.match import merge_close

OUT = Path("/home/user/drums-data/cache/adtof")
torch.set_num_threads(int(os.environ.get("ADTOF_THREADS", "2")))
_model = None


def model():
    global _model
    if _model is None:
        m = create_frame_rnn_model(calculate_n_bins())
        m.eval()
        _model = load_pytorch_weights(m, get_default_weights_path(), strict=False)
    return _model


picker = PeakPicker(thresholds=FRAME_RNN_THRESHOLDS, fps=100)


def transcribe(path):
    x = load_audio_for_model(str(path))
    with torch.no_grad():
        act = model()(x).cpu().numpy()
    peaks = picker.pick(act, labels=LABELS_5, label_offset=0)[0]
    return {"kick": sorted(peaks[35]), "snare": sorted(peaks[38]),
            "cymbal": merge_close(list(peaks[42]) + list(peaks[49]), 0.03)}


def run_item(item):
    a = item["audio"]
    if len(a) == 1 and a[0].get("gain", 1.0) == 1.0 and not a[0].get("raw48") and not item.get("start") and not item.get("duration"):
        return transcribe(a[0]["path"])
    tmp = Path("/dev/shm/d50_adtof_%d.wav" % os.getpid())
    sf.write(tmp, load_item(item), 48000, subtype="FLOAT")
    try:
        return transcribe(tmp)
    finally:
        tmp.unlink(missing_ok=True)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[1:]:
        f = OUT / f"{name}.json"
        done = json.load(open(f)) if f.exists() else {}
        t = time.time()
        for item in manifest(name):
            if item["id"] not in done:
                done[item["id"]] = run_item(item)
        json.dump(done, open(f, "w"))
        print(name, len(done), "items", f"{time.time() - t:.0f} s", flush=True)
