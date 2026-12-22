"""Make figure.json, hand.json and rig.json from the MakeHuman base body (CC0).

Usage: python3 strings/tools/build_models.py <source folder> [output folder]

The source folder holds base.obj, default.mhskel, default_weights.mhw and the
two .target files named in ADULT, all from the MakeHuman data folder.

Only MakeHuman data files (CC0) are read. None of its program code is used.
"""
import base64
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

FIGURE_HEIGHT = 5.3   # scene units, head to toe
HAND_LENGTH = 6.2     # scene units, cut forearm to middle fingertip
ADULT = ("caucasian-male-young", "universal-male-young-averagemuscle-averageweight")
POST = 1.15           # where the stand holds the arm, from the wrist (HAND.wristFromPost)
ARM_HALF, ARM_FULLER = 0.47, 0.17     # half the height of the forearm, and how much it grows
BLUNT = 0.72          # 1 is a ball, lower is a blunter end
ARM_STRAIGHT, ARM_DOME = 1.62, 0.42     # where its round end begins, and how long that is
STUB = 0.37           # forearm kept, as a share of wrist-to-fingertip length


# ---------------------------------------------------------------- reading

def load(folder):
    verts, faces, group = [], [], None
    for line in (folder / "base.obj").read_text().splitlines():
        p = line.split()
        if not p:
            continue
        if p[0] == "v":
            verts.append([float(x) for x in p[1:4]])
        elif p[0] == "g":
            group = p[1]
        elif p[0] == "f" and group == "body":
            faces.append([int(x.split("/")[0]) - 1 for x in p[1:]])
    verts = np.array(verts)
    for name in ADULT:                  # shape changes: "point dx dy dz"
        for line in (folder / f"{name}.target").read_text().splitlines():
            if line.strip() and not line.startswith("#"):
                i, *move = line.split()
                verts[int(i)] += [float(x) for x in move]
    skel = json.loads((folder / "default.mhskel").read_text())
    weights = json.loads((folder / "default_weights.mhw").read_text())["weights"]
    joints = {k: verts[v].mean(0) for k, v in skel["joints"].items()}
    heads = {n: joints[b["head"]] for n, b in skel["bones"].items()}
    tails = {n: joints[b["tail"]] for n, b in skel["bones"].items()}
    parents = {n: b["parent"] for n, b in skel["bones"].items()}
    return verts, np.array(faces), heads, tails, parents, weights


def merge_weights(count, weights, parents, mapping, names):
    """Join many source bones into a few. Unmapped bones follow their parent."""
    def target(bone):
        while bone is not None and bone not in mapping:
            bone = parents[bone]
        return mapping[bone] if bone else names[0]
    w = np.zeros((count, len(names)))
    for bone, pairs in weights.items():
        col = names.index(target(bone))
        for i, x in pairs:
            w[i, col] += x
    return w


# ---------------------------------------------------------------- mesh work

def edges_of(faces):
    e = np.concatenate([faces[:, [k, (k + 1) % 4]] for k in range(4)])
    return np.unique(np.sort(e, 1), axis=0)


def smooth(verts, faces, amount, rounds, shrink_fix=0.0):
    """Average each point with its neighbours. `amount` is 0..1 per point."""
    e = edges_of(faces)
    n = len(verts)
    deg = np.bincount(e.ravel(), minlength=n)[:, None]
    v = verts.copy()

    def step(v, k):
        s = np.zeros_like(v)
        np.add.at(s, e[:, 0], v[e[:, 1]])
        np.add.at(s, e[:, 1], v[e[:, 0]])
        return v + (s / deg - v) * amount[:, None] * k
    for _ in range(rounds):
        v = step(v, 1.0)
        if shrink_fix:
            v = step(v, -shrink_fix)
    return v


def compact(verts, faces, *extra):
    used = np.unique(faces)
    remap = np.full(len(verts), -1)
    remap[used] = np.arange(len(used))
    return (verts[used], remap[faces], *[x[used] for x in extra])


def subdivide(verts, faces, w):
    """One Catmull-Clark step for a closed quad mesh. Weights follow along."""
    n, m = len(verts), len(faces)
    data = np.hstack([verts, w])
    fp = data[faces].mean(1)
    raw = np.concatenate([faces[:, [k, (k + 1) % 4]] for k in range(4)])
    e, inv = np.unique(np.sort(raw, 1), axis=0, return_inverse=True)
    inv = inv.ravel()
    owner = np.tile(np.arange(m), 4)
    fsum = np.zeros((len(e), data.shape[1]))
    np.add.at(fsum, inv, fp[owner])
    mid = data[e].mean(1)
    ep = (data[e].sum(1) + fsum) / 4
    val = np.bincount(e.ravel(), minlength=n)[:, None]
    F = np.zeros_like(data)
    np.add.at(F, faces.ravel(), np.repeat(fp, 4, 0))
    R = np.zeros_like(data)
    np.add.at(R, e.ravel(), np.repeat(mid, 2, 0))
    vp = (F / val + 2 * R / val + (val - 3) * data) / val
    out = np.vstack([vp, ep, fp])
    ei = inv.reshape(4, m).T + n
    fi = np.arange(m) + n + len(e)
    quads = np.concatenate([
        np.stack([faces[:, k], ei[:, k], fi, ei[:, (k + 3) % 4]], 1)
        for k in range(4)])
    return out[:, :3], quads, out[:, 3:]


def cap(verts, faces, w, centre, axis):
    """Close one open quad edge loop with a slightly rounded end."""
    count = defaultdict(int)
    direct = {}
    for f in faces:
        for k in range(4):
            a, b = f[k], f[(k + 1) % 4]
            count[min(a, b), max(a, b)] += 1
            direct[min(a, b), max(a, b)] = (a, b)
    nxt = {b: a for a, b in (direct[k] for k, c in count.items() if c == 1)}
    start = next(iter(nxt))
    loop, at = [start], nxt[start]
    while at != start:
        loop.append(at)
        at = nxt[at]
    assert len(loop) == len(nxt), "expected a single open loop"
    assert len(loop) % 2 == 0, "expected an even loop"
    ring = verts[loop]
    ring = ring - np.outer((ring - centre) @ axis, axis)   # flat cut
    mid = ring.mean(0)
    for _ in range(12):                                    # even out the edge
        size = np.linalg.norm(ring - mid, axis=1).mean()
        ring = (ring + np.roll(ring, 1, 0) + np.roll(ring, -1, 0)) / 3
        ring = mid + (ring - mid) * size / np.linalg.norm(ring - mid, axis=1).mean()
    verts = verts.copy()
    verts[loop] = ring
    new_v, new_f, new_w, prev = [], [], [], loop
    base, radius = len(verts), np.linalg.norm(ring - mid, axis=1).mean()
    for share, out in ((1.0, .10), (.93, .17), (.72, .20), (.36, .21)):
        idx = list(range(base + len(new_v), base + len(new_v) + len(loop)))
        new_v += list(mid + (ring - mid) * share + axis * radius * out)
        new_w += list(w[loop])
        for k in range(len(loop)):
            j = (k + 1) % len(loop)
            new_f.append([prev[k], prev[j], idx[j], idx[k]])
        prev = idx
    c = base + len(new_v)
    new_v.append(mid + axis * radius * .21)
    new_w.append(w[loop].mean(0))
    for k in range(0, len(loop), 2):
        new_f.append([c, prev[k], prev[(k + 1) % len(loop)], prev[(k + 2) % len(loop)]])
    return (np.vstack([verts, new_v]), np.vstack([faces, new_f]), np.vstack([w, new_w]))


def normals_of(verts, faces):
    a, b, c, d = (verts[faces[:, k]] for k in range(4))
    fn = np.cross(c - a, d - b)
    n = np.zeros_like(verts)
    for k in range(4):
        np.add.at(n, faces[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def top4(w):
    idx = np.argsort(-w, axis=1)[:, :4]
    val = np.take_along_axis(w, idx, 1)
    val = val / val.sum(1, keepdims=True)
    q = np.floor(val * 255 + .5).astype(int)
    q[:, 0] += 255 - q.sum(1)
    idx = np.where(q > 0, idx, 0)
    return idx.astype(np.uint8), q.astype(np.uint8)


# ---------------------------------------------------------------- writing

def openness(verts, faces, normals, calm, ways=220):
    """How much open air each point sees, 0 to 1: creases are dark. Looks at the
    model from many sides and notes which points are in front. Where `calm` is
    1 it is smoothed much more: the head should show no trace of ears."""
    edges = np.vstack([faces[:, [i, (i + 1) % 4]] for i in range(4)])
    cell = np.linalg.norm(verts[edges[:, 0]] - verts[edges[:, 1]], axis=1).mean() * 0.9
    cloud = np.vstack([verts, verts[faces].mean(1), verts[edges].mean(1)])
    seen, total = np.zeros(len(verts)), np.zeros(len(verts))
    for i in range(ways):
        y = 1 - 2 * (i + 0.5) / ways
        a = i * np.pi * (3 - 5 ** 0.5)
        d = np.array([np.cos(a) * (1 - y * y) ** 0.5, y, np.sin(a) * (1 - y * y) ** 0.5])
        u = np.cross(d, [0.0, 0.0, 1.0] if abs(d[2]) < 0.9 else [1.0, 0.0, 0.0])
        u /= np.linalg.norm(u)
        v = np.cross(d, u)
        at = np.stack([cloud @ u, cloud @ v], 1)
        at = ((at - at.min(0)) / cell).astype(int)
        key = at[:, 0] * (at[:, 1].max() + 1) + at[:, 1]
        front = np.full(key.max() + 1, -np.inf)
        deep = cloud @ d
        np.maximum.at(front, key, deep)
        facing = np.maximum(normals @ d, 0)
        clear = np.clip(1 - (front[key[:len(verts)]] - deep[:len(verts)] - 2.2 * cell) / (3 * cell), 0, 1)
        seen += facing * clear
        total += facing
    out = seen / np.maximum(total, 1e-9)
    both = np.vstack([edges, edges[:, ::-1]])
    count = np.bincount(both[:, 0], minlength=len(verts))
    for _ in range(4):                            # no speckles
        out = 0.4 * out + 0.6 * np.bincount(both[:, 0], out[both[:, 1]], len(verts)) / np.maximum(count, 1)
    even = out
    for _ in range(150):
        even = 0.4 * even + 0.6 * np.bincount(both[:, 0], even[both[:, 1]], len(verts)) / np.maximum(count, 1)
    return np.clip(out + (even - out) * calm, 0, 1)


def write_gltf(path, name, verts, faces, w, joints):
    """joints: list of (name, parent index or -1, position). No rotations."""
    tris = np.vstack([faces[:, [0, 1, 2]], faces[:, [0, 2, 3]]])
    ji, jw = top4(w)
    ibm = np.tile(np.eye(4, dtype=np.float32), (len(joints), 1, 1))
    for k, (_, _, p) in enumerate(joints):
        ibm[k, 3, :3] = -np.asarray(p)            # column-major
    normals = normals_of(verts, faces)
    # `calm`: how much each point belongs to the head.
    calm = w[:, [j[0] == "head" for j in joints]].sum(1)
    air = np.round(openness(verts, faces, normals, calm) * 255).astype(np.uint8)
    print(name, 'openness', np.percentile(air / 255, [0, 5, 25, 50, 95]).round(2))
    parts = [
        (verts.astype(np.float32), 5126, "VEC3", 34962),
        (normals.astype(np.float32), 5126, "VEC3", 34962),
        (ji, 5121, "VEC4", 34962), (jw, 5121, "VEC4", 34962),
        (tris.astype(np.uint32).ravel(), 5125, "SCALAR", 34963),
        (ibm, 5126, "MAT4", None),
        (np.stack([air, air, air, np.full_like(air, 255)], 1), 5121, "VEC4", 34962)]
    blob, views, acc = b"", [], []
    for arr, kind, shape, target in parts:
        raw = arr.tobytes()
        view = {"buffer": 0, "byteOffset": len(blob), "byteLength": len(raw)}
        if target:
            view["target"] = target
        views.append(view)
        acc.append({"bufferView": len(views) - 1, "componentType": kind,
                    "count": len(arr), "type": shape})
        blob += raw + b"\0" * (-len(raw) % 4)
    acc[0]["min"], acc[0]["max"] = parts[0][0].min(0).tolist(), parts[0][0].max(0).tolist()
    acc[3]["normalized"] = acc[6]["normalized"] = True
    nodes = []
    for k, (n, parent, p) in enumerate(joints):
        origin = np.asarray(joints[parent][2]) if parent >= 0 else np.zeros(3)
        node = {"name": n, "translation": (np.asarray(p) - origin).tolist()}
        kids = [i for i, j in enumerate(joints) if j[1] == k]
        if kids:
            node["children"] = kids
        nodes.append(node)
    nodes.append({"name": name, "mesh": 0, "skin": 0})
    doc = {
        "asset": {"version": "2.0", "generator": "strings/tools/build_models.py",
                  "copyright": "Made from the MakeHuman base mesh, CC0 1.0"},
        "scene": 0, "scenes": [{"nodes": [0, len(joints)]}], "nodes": nodes,
        "meshes": [{"primitives": [{"indices": 4, "attributes": {
            "POSITION": 0, "NORMAL": 1, "JOINTS_0": 2, "WEIGHTS_0": 3, "COLOR_0": 6}}]}],
        "skins": [{"inverseBindMatrices": 5, "joints": list(range(len(joints)))}],
        "accessors": acc, "bufferViews": views, "buffers": [{"byteLength": len(blob)}]}
    doc["buffers"][0]["uri"] = "data:application/octet-stream;base64," + base64.b64encode(blob).decode()
    path.write_text(json.dumps(doc, separators=(",", ":")) + "\n")


def rounded(a, n=4):
    return np.round(np.asarray(a, float), n).tolist()


# ---------------------------------------------------------------- the figure

def cube_sphere(n):
    """Even quad sphere: unit directions and faces, facing outward."""
    seen, points, faces = {}, [], []
    t = np.tan(np.linspace(-np.pi / 4, np.pi / 4, n + 1))
    for axis in range(3):
        for sign in (-1, 1):
            def at(i, j):
                key = [0, 0, 0]
                key[axis], key[(axis + 1) % 3], key[(axis + 2) % 3] = (n if sign > 0 else 0), i, j
                key = tuple(key)
                if key not in seen:
                    p = np.zeros(3)
                    p[axis], p[(axis + 1) % 3], p[(axis + 2) % 3] = sign, t[i], t[j]
                    seen[key] = len(points)
                    points.append(p / np.linalg.norm(p))
                return seen[key]
            for i in range(n):
                for j in range(n):
                    q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
                    faces.append(q if sign > 0 else q[::-1])
    return np.array(points), np.array(faces)


def farthest_hit(origin, dirs, tris):
    """Distance to the outermost triangle along each ray, 0 when none."""
    a, e1, e2 = tris[:, 0], tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0]
    s = origin - a
    q = np.cross(s, e1)
    far = np.zeros(len(dirs))
    aim = tris - origin
    aim /= np.linalg.norm(aim, axis=2, keepdims=True)
    centre = aim.mean(1)
    centre /= np.linalg.norm(centre, axis=1, keepdims=True)
    spread = np.einsum("ijk,ik->ij", aim, centre).min(1) - 1e-3
    all_tris = (a, e1, e2, s, q)
    for k, d in enumerate(dirs):
        a, e1, e2, s, q = (x[centre @ d >= spread] for x in all_tris)
        h = np.cross(d, e2)
        det = np.einsum("ij,ij->i", e1, h)
        det = np.where(np.abs(det) < 1e-12, 1e-12, det)
        u = np.einsum("ij,ij->i", s, h) / det
        v = (q @ d) / det
        dist = np.einsum("ij,ij->i", e2, q) / det
        ok = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (dist > 0)
        if ok.any():
            far[k] = dist[ok].max()
    return far


def plain_head(verts, faces, w, names, joint):
    """Swap the head for one smooth surface: no eyes, no mouth, a soft profile.

    The new head is the old outline seen from the middle of the head, blurred.
    It reaches a little way down the neck so the two overlap without a gap.
    """
    middle = joint + [0, .48, .04]
    up = np.array([0, .93, .36])                 # tilted: nape high, chin low
    up /= np.linalg.norm(up)
    seam = joint + [0, -.19, -.06]
    height = (verts - seam) @ up
    near = np.abs(verts[:, 0]) < 1.6
    head_faces = faces[(height[faces] > -.75).all(1) & near[faces].all(1)]
    tris = verts[np.vstack([head_faces[:, [0, 1, 2]], head_faces[:, [0, 2, 3]]])]
    dirs, quads = cube_sphere(30)
    r = farthest_hit(middle, dirs, tris)
    drop = dirs @ up
    floor = np.where(drop < -1e-3, ((seam - middle) @ up - .35) / np.minimum(drop, -1e-3), np.inf)
    r = np.minimum(np.where(r > 0, r, np.inf), floor)
    e = edges_of(quads)
    deg = np.bincount(e.ravel(), minlength=len(r))

    def blur(x, amount, rounds):
        for _ in range(rounds):
            total = np.bincount(e[:, 0], x[e[:, 1]], len(x)) + np.bincount(e[:, 1], x[e[:, 0]], len(x))
            x = x + (total / deg - x) * amount
        return x
    face = np.clip((dirs[:, 2] - .15) / .35, 0, 1) * np.clip((dirs[:, 1] + .85) / .25, 0, 1)
    for _ in range(12):                          # fill eyes and mouth, then soften
        r = r + (np.maximum(r, blur(r, 1.0, 6)) - r) * face
    r = blur(r, face * .9, 30)
    r = blur(r, .5 * np.clip((dirs[:, 1] + .8) / .4, 0, 1), 16)
    # Sit just outside the old neck at the seam and dip inside it lower down.
    level = (middle + dirs * r[:, None] - seam) @ up
    r = r + np.interp(level, [-.36, -.12, .1, .5], [-.06, .015, .03, 0])
    new = middle + dirs * r[:, None]

    chin = (w[:, names.index("head")] > .3) & (verts[:, 2] > joint[2] + .62)
    faces = faces[~(near[faces].all(1) & ((height[faces] > -.02).all(1) | chin[faces].any(1)))]
    lookup = np.flatnonzero(near & (height > -.9))
    nearest = lookup[((new[:, None] - verts[lookup][None]) ** 2).sum(2).argmin(1)]
    hw = w[nearest].copy()
    solid = (new - seam) @ up > .35
    hw[solid] = 0
    hw[solid, names.index("head")] = 1
    hw = blur_rows(hw, e, deg, 8)
    faces = np.vstack([faces, quads + len(verts)])
    return compact(np.vstack([verts, new]), faces, np.vstack([w, hw]))


def blur_rows(x, e, deg, rounds):
    for _ in range(rounds):
        total = np.zeros_like(x)
        np.add.at(total, e[:, 0], x[e[:, 1]])
        np.add.at(total, e[:, 1], x[e[:, 0]])
        x = (x + total / deg[:, None]) / 2
    return x


def pieces(faces, count):
    """Number of the connected piece each point belongs to."""
    label, e = np.arange(count), edges_of(faces)
    while True:
        low = np.minimum(label[e[:, 0]], label[e[:, 1]])
        new = label.copy()
        np.minimum.at(new, e[:, 0], low)
        np.minimum.at(new, e[:, 1], low)
        new = new[new]
        if (new == label).all():
            return label
        label = new


def edge_loop(faces):
    """The one open edge of a surface, as points in order."""
    count, direct = defaultdict(int), {}
    for f in faces:
        for a, b in zip(f, np.roll(f, -1)):
            count[min(a, b), max(a, b)] += 1
            direct[min(a, b), max(a, b)] = (a, b)
    nxt = {b: a for a, b in (direct[k] for k, c in count.items() if c == 1)}
    loop = [next(iter(nxt))]
    while nxt[loop[-1]] != loop[0]:
        loop.append(nxt[loop[-1]])
    assert len(loop) == len(nxt), "expected a single open loop"
    return np.array(loop)


def join_neck(verts, faces, w, joint, scale):
    """Make head and neck one skin.

    plain_head() leaves the head as a shell over the neck, and its edge shows
    when the neck bends. Cut both a little apart, bridge the gap, and soften.
    """
    up = np.array([0, .93, .36]) / np.linalg.norm([.93, .36])
    seam = joint + np.array([0, -.19, -.06]) * scale
    height = (verts - seam) @ up / scale
    piece = pieces(faces, len(verts))
    is_head = (piece == piece[verts[:, 1].argmax()])[faces[:, 0]]
    near = (np.abs(verts[:, 0]) < 1.6 * scale)[faces].all(1)
    skull = faces[is_head & (height[faces] > .10).all(1)]
    body = faces[~is_head & ~(near & (height[faces] > -.12).any(1))]
    own = pieces(body, len(verts))[body[:, 0]]
    body = body[own == np.bincount(own).argmax()]          # drop loose scraps

    side = np.cross(up, [1, 0, 0])
    loops = []
    for part in (body, skull):
        loop = edge_loop(part)
        q = verts[loop] - verts[loop].mean(0)
        a = np.unwrap(np.arctan2(q @ side, q[:, 0]))
        if a[-1] < a[0]:
            loop, a = loop[::-1], a[::-1]
        first = np.argmin(np.mod(a, 2 * np.pi))
        loop = np.roll(loop, -first)
        a = np.unwrap(np.roll(a, -first))
        a -= 2 * np.pi * np.floor(a[0] / (2 * np.pi))
        loops.append((np.append(loop, loop[0]), np.append(a, a[0] + 2 * np.pi)))
    (low, la), (high, ha) = loops
    i = j = 0
    bridge = []
    while i + 1 < len(low) or j + 1 < len(high):
        if j + 1 == len(high) or (i + 1 < len(low) and la[i + 1] <= ha[j + 1]):
            bridge.append([low[i], low[i + 1], high[j], high[j]])
            i += 1
        else:
            bridge.append([low[i], high[j + 1], high[j], high[j]])
            j += 1
    bridge = np.array(bridge)
    a, b, c = (verts[bridge[:, k]] for k in range(3))
    outward = np.einsum("ij,ij->i", np.cross(b - a, c - a), (a + b + c) / 3 - seam).sum()
    if outward < 0:
        bridge = bridge[:, [1, 0, 2, 3]]
    verts, faces, w, height = compact(verts, np.vstack([body, skull, bridge]), w, height)
    here = np.clip(1.3 - np.abs(height - .06) / .42, 0, 1) * (np.abs(verts[:, 0]) < 1.6 * scale)
    verts = smooth(verts, faces, here * .6, 60, 1.0)
    # The sides of the head still hold dips where the ears were.
    out = (verts - joint - np.array([0, .48, .04]) * scale) / scale
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    ears = np.clip((np.abs(out[:, 0]) - .35) / .3, 0, 1) * np.clip((height - .1) / .25, 0, 1) * (np.abs(verts[:, 0]) < 1.6 * scale)
    verts = smooth(verts, faces, ears * .7, 260, 1.0)
    e = edges_of(faces)
    e = e[e[:, 0] != e[:, 1]]
    deg = np.bincount(e.ravel(), minlength=len(verts))
    wide = np.clip(1.4 - np.abs(height - .08) / .55, 0, 1)[:, None] * (np.abs(verts[:, :1]) < 1.6 * scale)
    for _ in range(60):
        w = w + (blur_rows(w, e, deg, 1) - w) * wide
    return verts, faces, w


def build_figure(src, out):
    verts, faces, heads, tails, parents, weights = src
    bones = [  # name, parent, source bone whose head is the joint, end point
        ("pelvis", None, "root", tails["spine05"]),
        ("abdomen", "pelvis", "spine04", heads["spine02"]),
        ("chest", "abdomen", "spine02", heads["neck01"]),
        ("neck", "chest", "neck01", heads["head"]),
        ("head", "neck", "head", tails["head"])]
    mapping = {"root": "pelvis", "spine05": "pelvis", "spine04": "abdomen",
               "spine03": "abdomen", "spine02": "chest", "neck01": "neck", "head": "head"}
    for s in "LR":
        bones += [
            (f"upperarm.{s}", "chest", f"upperarm01.{s}", heads[f"lowerarm01.{s}"]),
            (f"forearm.{s}", f"upperarm.{s}", f"lowerarm01.{s}", heads[f"wrist.{s}"]),
            (f"hand.{s}", f"forearm.{s}", f"wrist.{s}", tails[f"finger3-3.{s}"]),
            (f"thigh.{s}", "pelvis", f"upperleg01.{s}", heads[f"lowerleg01.{s}"]),
            (f"shin.{s}", f"thigh.{s}", f"lowerleg01.{s}", heads[f"foot.{s}"]),
            (f"foot.{s}", f"shin.{s}", f"foot.{s}", tails[f"toe1-2.{s}"])]
        mapping |= {f"upperarm01.{s}": f"upperarm.{s}", f"lowerarm01.{s}": f"forearm.{s}",
                    f"wrist.{s}": f"hand.{s}", f"upperleg01.{s}": f"thigh.{s}",
                    f"lowerleg01.{s}": f"shin.{s}", f"foot.{s}": f"foot.{s}"}
    names = [b[0] for b in bones]
    w = merge_weights(len(verts), weights, parents, mapping, names)
    verts, faces, w = compact(verts, faces, w)

    # Plain chest: relax a patch around each side until it is smooth.
    chest = np.flatnonzero((w[:, names.index("chest")] > .5) & (np.abs(verts[:, 0]) > .5))
    for side in (-1, 1):
        own = chest[verts[chest, 0] * side > 0]
        peak = verts[own[verts[own, 2].argmax()]]
        away = np.linalg.norm(verts - peak, axis=1)
        verts = smooth(verts, faces, np.clip((1.15 - away) / .35, 0, 1), 400)
    verts, faces, w = plain_head(verts, faces, w, names, heads["head"])
    # Soften the body: lose small anatomy, keep the volume. Hands stay crisp.
    keep = w[:, names.index("hand.L")] + w[:, names.index("hand.R")]
    torso = w[:, [names.index(n) for n in ("pelvis", "abdomen", "chest")]].sum(1)
    verts = smooth(verts, faces, (1 - keep) * .5, 6, 1.02)
    verts = smooth(verts, faces, torso.clip(0, 1) * np.clip(verts[:, 2] / .5, 0, 1) * .6, 14)

    joints = np.array([heads[b[2]] for b in bones])
    joints[0] = tails["root"]
    ends = np.array([b[3] for b in bones])
    low, high = verts[:, 1].min(), verts[:, 1].max()
    scale = FIGURE_HEIGHT / (high - low)
    move = np.array([0, -low, 0])
    verts, joints, ends = ((x + move) * scale for x in (verts, joints, ends))
    tree = [(b[0], names.index(b[1]) if b[1] else -1, joints[k]) for k, b in enumerate(bones)]
    # Only the picture gets the joined neck: sizes and tie points stay the same.
    write_gltf(out / "figure.json", "figure", *join_neck(verts, faces, w, joints[names.index("head")], scale), tree)

    # Physics needs a box-like size for each part, and front surface points
    # where strings can be tied.
    n = normals_of(verts, faces)
    main = w.argmax(1)
    parts = []
    for k, b in enumerate(bones):
        own = verts[main == k]
        lo, hi = own.min(0), own.max(0)
        parts.append({"name": b[0], "parent": tree[k][1], "joint": rounded(joints[k]),
                      "end": rounded(ends[k]), "centre": rounded((lo + hi) / 2),
                      "size": rounded(hi - lo)})
    # Front of the body, top of the feet, and the more open side of the hands.
    facing = np.where(np.char.startswith(np.array(names), "foot")[main], n[:, 1], n[:, 2])
    facing = facing + .35 * np.char.startswith(np.array(names), "hand")[main]
    ties = [{"part": int(main[i]), "at": rounded(verts[i])}
            for i in np.flatnonzero((facing > .6) & (w.max(1) > .5))]
    return {"parts": parts, "ties": ties}


# ---------------------------------------------------------------- the big hand

def round_arm(verts, faces, cut, axis):
    """Make the forearm even in width, with a round end.

    The real arm widens quickly and is cut flat, which looks like a trumpet.
    """
    start, x = .15, verts[:, 0]
    at = np.arange(start, cut[0], .1)
    near = [verts[np.abs(x - a) < .1] for a in at]
    size = lambda pick: [np.interp(x, at, [pick(p[:, i]) for p in near]) for i in (1, 2)]
    low, high = size(np.min), size(np.max)
    mid = np.stack([(a + b) / 2 for a, b in zip(low, high)], 1)
    half = np.stack([(b - a) / 2 for a, b in zip(low, high)], 1)
    off = (verts[:, 1:] - mid) / half                       # 1 is on the skin

    # Where it should be: the same width from the wrist to the end.
    u = np.clip((x - start) / .75, 0, 1)
    u = (u * u * (3 - 2 * u))[:, None]
    fuller = 1 + ARM_FULLER * np.clip((x - start) / (cut[0] - start), 0, 1)[:, None]
    new_half = half * (1 - u) + np.array([[ARM_HALF, ARM_HALF * 1.12]]) * fuller * u
    new_mid = mid * (1 - u) + np.column_stack([new_half[:, 0] - ARM_HALF - .02, np.full(len(x), .01)]) * u    # flat underneath
    side = x > start
    new_x = start + (x - start) * (ARM_STRAIGHT - start) / (cut[0] - start)
    moved = np.column_stack([new_x, new_mid + off * new_half])

    # The flat end becomes a dome.
    radius = half[x > cut[0]].mean()
    out, rho = (verts - cut) @ axis / radius, np.linalg.norm(off, axis=1)
    end = side & (out > 0)
    a = np.clip((out + np.clip(1 - rho, 0, 1)) / 1.21, 0, 1) * np.pi / 2
    way = off / np.maximum(rho, 1e-6)[:, None]
    dome = np.column_stack([ARM_STRAIGHT + ARM_DOME * np.sin(a) ** BLUNT, new_mid + way * (np.cos(a) ** BLUNT)[:, None] * new_half])
    result = np.where(end[:, None], dome, np.where(side[:, None], moved, verts))
    return smooth(result, faces, np.clip((x - start) / .5, 0, 1) * .5, 14, 1.02)


def build_hand(src, out):
    verts, faces, heads, tails, parents, weights = src
    bones = [("forearm", None, "lowerarm01.R"), ("palm", "forearm", "wrist.R")]
    mapping = {"lowerarm01.R": "forearm", "wrist.R": "palm"}
    fingers = ("thumb", "index", "middle", "ring", "pinky")
    for f, label in enumerate(fingers, 1):
        for j in (1, 2, 3):
            bones.append((f"{label}{j}", "palm" if j == 1 else f"{label}{j-1}", f"finger{f}-{j}.R"))
            mapping[f"finger{f}-{j}.R"] = f"{label}{j}"
    names = [b[0] for b in bones]
    w = merge_weights(len(verts), weights, parents, mapping, names)

    # Keep the part of the arm beyond the cut.
    wrist, tip = heads["wrist.R"], tails["finger3-3.R"]
    axis = heads["lowerarm02.R"] - wrist
    axis /= np.linalg.norm(axis)
    cut = wrist + axis * STUB * np.linalg.norm(tip - wrist)
    mid = verts[faces].mean(1)
    near = np.linalg.norm(mid - wrist, axis=1) < 2.2
    faces = faces[near & ((mid - cut) @ axis < 0)]
    verts, faces, w = compact(verts, faces, w)
    verts, faces, w = cap(verts, faces, w, cut, axis)
    w = np.maximum(w, 0)
    w[w.sum(1) < 1e-6, 0] = 1
    w /= w.sum(1, keepdims=True)
    for _ in range(2):
        verts, faces, w = subdivide(verts, faces, w)
    verts = smooth(verts, faces, np.full(len(verts), .5), 4, 1.02)

    # Turn it: fingers along -x, palm down, thumb toward +z.
    knuckles = np.mean([heads[f"finger{f}-1.R"] for f in (2, 3, 4, 5)], 0)
    x = wrist - knuckles
    x /= np.linalg.norm(x)
    z = heads["finger2-1.R"] - heads["finger5-1.R"]
    z -= x * (z @ x)
    z /= np.linalg.norm(z)
    turn = np.stack([x, np.cross(z, x), z])
    joints = np.array([heads[b[2]] for b in bones])
    joints[0] = cut
    ends = np.array([wrist, knuckles] + [tails[b[2]] for b in bones[2:]])
    verts, joints, ends = ((p - wrist) @ turn.T for p in (verts, joints, ends))
    scale = HAND_LENGTH / np.ptp(verts[:, 0])
    verts, joints, ends = verts * scale, joints * scale, ends * scale
    tree = [(b[0], names.index(b[1]) if b[1] else -1, joints[k]) for k, b in enumerate(bones)]
    # Strings are placed before the arm is reshaped, so its shape never moves them.
    n = normals_of(verts, faces)
    verts = round_arm(verts, faces, joints[0], turn @ axis)
    write_gltf(out / "hand.json", "hand", verts, faces, w, tree)

    ji, jw = top4(w)
    under = np.flatnonzero(n[:, 1] < -.75)[::5]
    ties = [{"at": rounded(verts[i]), "joints": ji[i].tolist(), "weights": rounded(jw[i] / 255)}
            for i in under]
    arm = np.abs(verts[:, 0] - POST) < .3
    drop = float(joints[0][1] - verts[arm, 1].min())      # from the bone down to the skin
    return {"armDepth": round(drop, 4), "joints": [{"name": t[0], "parent": t[1], "at": rounded(t[2]), "end": rounded(ends[k])}
                       for k, t in enumerate(tree)], "ties": ties}


def main():
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).parent.parent / "models"
    src = load(Path(sys.argv[1]))
    rig = {"figure": build_figure(src, out), "hand": build_hand(src, out)}
    (out / "rig.json").write_text(json.dumps(rig, separators=(",", ":")) + "\n")
    for f in ("figure.json", "hand.json", "rig.json"):
        print(f, (out / f).stat().st_size)
    print({p["name"]: p["size"] for p in rig["figure"]["parts"]})
    print("figure ties", len(rig["figure"]["ties"]), "hand ties", len(rig["hand"]["ties"]))


if __name__ == "__main__":
    main()
