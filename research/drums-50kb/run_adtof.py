"""Run ADTOF (github.com/xavriley/ADTOF-pytorch) on MDB Drums and save its hits.

Default cutoffs. ADTOF classes: 35 kick, 38 snare, 47 tom, 42 hi-hat, 49 cymbal/ride.
Hi-hat and cymbal are merged into 'cymbal' (hits closer than 30 ms count once). Toms are dropped.
Usage: python run_adtof.py OUT.json [song ...]
"""
import json, sys, time
import numpy as np
import torch
from adtof_pytorch import (calculate_n_bins, create_frame_rnn_model, load_audio_for_model,
                           load_pytorch_weights, PeakPicker, FRAME_RNN_THRESHOLDS, LABELS_5,
                           get_default_weights_path)
from d50 import mdb
from d50.match import merge_close

torch.set_num_threads(4)
model = create_frame_rnn_model(calculate_n_bins())
model.eval()
model = load_pytorch_weights(model, get_default_weights_path(), strict=False)
picker = PeakPicker(thresholds=FRAME_RNN_THRESHOLDS, fps=100)


def transcribe(path):
    x = load_audio_for_model(str(path))
    with torch.no_grad():
        act = model(x).cpu().numpy()
    peaks = picker.pick(act, labels=LABELS_5, label_offset=0)[0]
    return {"kick": sorted(peaks[35]), "snare": sorted(peaks[38]),
            "cymbal": merge_close(list(peaks[42]) + list(peaks[49]), 0.03),
            "cymbal_unmerged": sorted(list(peaks[42]) + list(peaks[49]))}


if __name__ == "__main__":
    out = sys.argv[1]
    names = sys.argv[2:] or mdb.songs()
    result = {}
    for kind in ("drum_only", "full_mix"):
        for s in names:
            t = time.time()
            result[f"{kind}/{s}"] = transcribe(mdb.audio(s, kind))
            print(kind, s, {k: len(v) for k, v in result[f"{kind}/{s}"].items()}, f"{time.time()-t:.1f}s", flush=True)
    json.dump(result, open(out, "w"))
