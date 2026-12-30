"""Audio loading for manifest items: read with soundfile, resample to 48 kHz with soxr (quality HQ),
sum the listed files with their gains. Stereo stays stereo. This exact path reproduces the T6 numbers."""
from __future__ import annotations
import numpy as np
import soundfile as sf
import soxr

RATE = 48000


def read48(path, raw48=None, start=None, duration=None):
    """Return float32 array (samples, channels) at 48 kHz."""
    if raw48:
        x = np.fromfile(path, dtype="<f4").reshape(-1, int(raw48))
        sr = RATE
        if start or duration:
            a = int(round((start or 0) * sr))
            b = len(x) if duration is None else a + int(round(duration * sr))
            x = x[a:b]
    else:
        info = sf.info(path)
        sr = info.samplerate
        a = int(round((start or 0) * sr))
        n = -1 if duration is None else int(round(duration * sr))
        x, sr = sf.read(path, start=a, frames=n, dtype="float32", always_2d=True)
    if x.shape[1] > 2:
        x = x[:, [0, x.shape[1] - 1]]
    if sr != RATE:
        x = soxr.resample(x, sr, RATE, quality="HQ").astype(np.float32)
    return np.ascontiguousarray(x, dtype=np.float32)


def load_item(item):
    """Mix all files of a manifest item. Returns float32 (samples, 1 or 2).
    A file entry may carry its own "start"/"duration" (cut inside that file, seconds) and "offset"
    (where the cut is placed in the item, seconds). If any entry does, the result is exactly item["length"] long."""
    placed = any(("offset" in a) or ("start" in a) or ("duration" in a) for a in item["audio"])
    parts = []
    for a in item["audio"]:
        st = a["start"] if "start" in a else item.get("start")
        du = a["duration"] if "duration" in a else item.get("duration")
        parts.append((read48(a["path"], a.get("raw48"), st, du), float(a.get("gain", 1.0)),
                      int(round(float(a.get("offset", 0.0)) * RATE))))
    n = int(round(item["length"] * RATE)) if placed else max(len(p) for p, _, _ in parts)
    ch = max(p.shape[1] for p, _, _ in parts)
    out = np.zeros((n, ch), dtype=np.float32)
    for p, g, o in parts:
        if p.shape[1] < ch:
            p = np.repeat(p, ch, axis=1)
        if o < 0:
            p, o = p[-o:], 0
        m = min(len(p), n - o)
        if m > 0:
            out[o:o + m] += g * p[:m]
    return out


# ---- band spectrogram on the same 5 ms clock as the T6 proposals -------------------------------
NFFT = 1024
HOP = 240
BANDS = 24


def _filters():
    f = np.fft.rfftfreq(NFFT, 1 / RATE)
    mel = lambda hz: 2595 * np.log10(1 + hz / 700)
    inv = lambda m: 700 * (10 ** (m / 2595) - 1)
    edges = inv(np.linspace(mel(40.0), mel(18000.0), BANDS + 2))
    w = np.zeros((BANDS, len(f)), dtype=np.float32)
    for b in range(BANDS):
        lo, mid, hi = edges[b], edges[b + 1], edges[b + 2]
        up = (f - lo) / max(mid - lo, 1e-9)
        down = (hi - f) / max(hi - mid, 1e-9)
        w[b] = np.clip(np.minimum(up, down), 0, None)
        if w[b].sum() == 0:
            w[b, np.argmin(np.abs(f - mid))] = 1
    return w


_W = _filters()
_WIN = np.hanning(NFFT).astype(np.float32)


def bands(x):
    """x: float32 (samples, ch). Returns float16 (frames, 24): log(1 + 1000 * band magnitude) of the mid signal.
    Frame i is centred on sample i * 240, the same clock as T6 proposals (time = frame / 200 s)."""
    mono = x.mean(axis=1)
    n = int(np.ceil(len(mono) / HOP))
    pad = np.concatenate([np.zeros(NFFT // 2, np.float32), mono, np.zeros(NFFT + HOP, np.float32)])
    out = np.empty((n, BANDS), dtype=np.float16)
    step = 4096
    for a in range(0, n, step):
        b = min(n, a + step)
        idx = (np.arange(a, b)[:, None] * HOP) + np.arange(NFFT)[None, :]
        mag = np.abs(np.fft.rfft(pad[idx] * _WIN, axis=1)).astype(np.float32) / (NFFT / 4)
        out[a:b] = np.log1p(1000.0 * (mag @ _W.T)).astype(np.float16)
    return out
