"""The SD50 model file: one JSON line, at most 50,000 bytes on disk.

File = {"data": "<base64>", "digest": "<sha256 hex of the decoded bytes>"} + newline   (same envelope as T6).
File size = 88 + 4 * ceil(N / 3) bytes for N packed bytes, so N <= 37,434.

Packed bytes, little-endian:
  'SD50'            4 bytes
  version           u8 (1)
  flags             u8  bit0 = T6 bytes included (the net then also reads the three T6 log-odds)
                        bit1 = activation is ReLU (else tanh)
  context           u8  0 none, 3 = c03, 6 = c06, 10 = c10  (extra input columns, see d50/pack.py)
  nets K            u8  1 = one network with 3 outputs; 3 = one small network per drum (1 output each)
  per net           u8 layers L, then (L + 1) u16 sizes: inputs, hidden..., outputs
  cutoffs           3 float32      kick, snare, cymbal
  gaps              3 u8           minimum gap between hits of one drum, in ms
  skip              3 int8         only if bit0: skip weight * 32 on the T6 log-odds of each drum
  [T6]              u16 length + the unchanged T6 bytes, only if bit0
  input shift       n_in int8      input = (x - shift/32) * 2 ** (gain / 8)
  input gain        n_in int8
  per net, per layer   in*out int8 weights (input-major: index = i * out + j), out float32 scales, out float32 biases
Real weight = int8 * scale[j]. Hidden layers use tanh (or ReLU). The outputs of the nets, put side by side, are
one logit per drum (kick, snare, cymbal); score = sigmoid.
"""
from __future__ import annotations
import base64, hashlib, json, struct
import numpy as np

LIMIT = 50000
CTX = {0: None, 3: "c03", 6: "c06", 10: "c10"}
CTX_CODE = {v: k for k, v in CTX.items()}


def file_bytes(n):
    return 88 + 4 * ((n + 2) // 3)


def write(path, nets, shift, gain, cuts, gaps, relu=False, context=None, t6=None, skip=None):
    """nets: list of networks; a network is a list of layers (q int8 [in, out], scale float32 [out], bias float32 [out]).
    Returns the file size in bytes."""
    flags = (1 if t6 is not None else 0) | (2 if relu else 0)
    b = bytearray(b"SD50")
    b += struct.pack("<BBBB", 1, flags, CTX_CODE[context], len(nets))
    for layers in nets:
        sizes = [layers[0][0].shape[0]] + [q.shape[1] for q, _, _ in layers]
        b += struct.pack("<B", len(layers)) + struct.pack(f"<{len(sizes)}H", *sizes)
    assert sum(layers[-1][0].shape[1] for layers in nets) == 3
    b += struct.pack("<3f", *[float(c) for c in cuts])
    b += struct.pack("<3B", *[int(round(g * 1000)) for g in gaps])
    if t6 is not None:
        b += struct.pack("<3b", *[int(round(s * 32)) for s in skip])
        b += struct.pack("<H", len(t6)) + bytes(t6)
    b += np.asarray(shift, dtype=np.int8).tobytes() + np.asarray(gain, dtype=np.int8).tobytes()
    for layers in nets:
        for q, s, bias in layers:
            assert q.dtype == np.int8 and np.abs(q.astype(int)).max() <= 127
            b += q.tobytes() + np.asarray(s, dtype="<f4").tobytes() + np.asarray(bias, dtype="<f4").tobytes()
    text = json.dumps({"data": base64.b64encode(bytes(b)).decode(), "digest": hashlib.sha256(bytes(b)).hexdigest()},
                      separators=(",", ":")) + "\n"
    assert len(text) == file_bytes(len(b)), (len(text), len(b))
    if len(text) > LIMIT:
        raise ValueError(f"model file would be {len(text)} bytes, over {LIMIT}")
    with open(path, "w") as f:
        f.write(text)
    return len(text)


def set_cuts(path, cuts, gaps=None):
    """Rewrite the cutoffs (and gaps) stored in a model file. Nothing else changes."""
    j = json.loads(open(path, "rb").read())
    b = bytearray(base64.b64decode(j["data"], validate=True))
    K = b[7]
    o = 8
    for _ in range(K):
        o += 1 + 2 * (b[o] + 1)
    struct.pack_into("<3f", b, o, *[float(c) for c in cuts])
    if gaps is not None:
        struct.pack_into("<3B", b, o + 12, *[int(round(g * 1000)) for g in gaps])
    text = json.dumps({"data": base64.b64encode(bytes(b)).decode(), "digest": hashlib.sha256(bytes(b)).hexdigest()},
                      separators=(",", ":")) + "\n"
    assert len(text) <= LIMIT
    with open(path, "w") as f:
        f.write(text)
    return len(text)


class Model:
    """Reader. Everything used for scoring comes from the file on disk."""

    def __init__(self, path):
        raw = open(path, "rb").read()
        self.file_bytes = len(raw)
        assert self.file_bytes <= LIMIT, self.file_bytes
        j = json.loads(raw)
        assert raw == (json.dumps(j, separators=(",", ":")) + "\n").encode()
        b = base64.b64decode(j["data"], validate=True)
        assert hashlib.sha256(b).hexdigest() == j["digest"]
        assert b[:4] == b"SD50"
        ver, flags, ctx, K = struct.unpack_from("<BBBB", b, 4)
        assert ver == 1 and K >= 1
        o = 8
        self.sizes = []
        for _ in range(K):
            L = b[o]; o += 1
            self.sizes.append(list(struct.unpack_from(f"<{L + 1}H", b, o))); o += 2 * (L + 1)
        assert sum(s[-1] for s in self.sizes) == 3 and len({s[0] for s in self.sizes}) == 1
        self.cuts = list(struct.unpack_from("<3f", b, o)); o += 12
        self.gaps = [g / 1000 for g in struct.unpack_from("<3B", b, o)]; o += 3
        self.relu = bool(flags & 2)
        self.context = CTX[ctx]
        self.t6 = None
        self.skip = None
        if flags & 1:
            self.skip = [s / 32 for s in struct.unpack_from("<3b", b, o)]; o += 3
            n, = struct.unpack_from("<H", b, o); o += 2
            self.t6 = b[o:o + n]; o += n
        n_in = self.sizes[0][0]
        self.shift = np.frombuffer(b, dtype=np.int8, count=n_in, offset=o).astype(np.float64) / 32; o += n_in
        self.gain = 2.0 ** (np.frombuffer(b, dtype=np.int8, count=n_in, offset=o).astype(np.float64) / 8); o += n_in
        self.nets = []
        for sizes in self.sizes:
            layers = []
            for a, c in zip(sizes[:-1], sizes[1:]):
                q = np.frombuffer(b, dtype=np.int8, count=a * c, offset=o).reshape(a, c).astype(np.float64); o += a * c
                s = np.frombuffer(b, dtype="<f4", count=c, offset=o).astype(np.float64); o += 4 * c
                bias = np.frombuffer(b, dtype="<f4", count=c, offset=o).astype(np.float64); o += 4 * c
                assert np.all(s > 0) and np.all(np.isfinite(s)) and np.all(np.isfinite(bias))
                layers.append((q * s[None, :], bias))
            self.nets.append(layers)
        assert o == len(b), (o, len(b))
        self.packed = len(b)

    def inputs(self, x, ctx=None, p=None):
        """Build the input matrix: 361 features [+ context] [+ T6 log-odds / 14]."""
        cols = [np.asarray(x, dtype=np.float64)]
        if self.context:
            cols.append(np.asarray(ctx, dtype=np.float64))
        if self.t6 is not None:
            pp = np.clip(np.asarray(p, dtype=np.float64), 1e-12, 1 - 1e-12)
            self.l = np.clip(np.log(pp / (1 - pp)), -14, 14)
            cols.append(self.l / 14)
        return np.concatenate(cols, axis=1)

    def logits(self, x, ctx=None, p=None):
        h0 = (self.inputs(x, ctx, p) - self.shift) * self.gain
        outs = []
        for layers in self.nets:
            h = h0
            for n, (w, bias) in enumerate(layers):
                h = h @ w + bias
                if n < len(layers) - 1:
                    h = np.maximum(h, 0) if self.relu else np.tanh(h)
            outs.append(h)
        h = np.concatenate(outs, axis=1)
        if self.t6 is not None:
            h = h + self.l * np.asarray(self.skip)[None, :]
        return h

    def scores(self, x, ctx=None, p=None):
        return 1 / (1 + np.exp(-self.logits(x, ctx, p)))
