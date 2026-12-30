"""Scores for the overlap clip panels (kit-reserve, add-dev, kit-dev, add-train).

A panel is a list of groups. One group = one background rendered 8 times
(mask bit 0 = kick added, bit 1 = snare added, bit 2 = cymbal added), see
js/render_panel.mjs. This file scores any detector output on such a panel the
same way the published reports did (scripts/research/listening: metrics.mjs pair(),
percussion/attacks.mjs events(), triple/effect.mjs factorial()):

- pooled matched hits / false hits / labels at +-50 ms and +-25 ms, per drum and together;
  false hits in drumless clips (clips with no drum label) and in clips with drums;
- on the full clips (mask 7): was each ADDED strike found, complete triples (all three found),
  same-timestamp triples (all three matched to one detector time), split by kit and by carry
  (dry / cymbal still ringing = cymbal + wash + both / snare still ringing);
- removal checks: "absent" = with the strike taken out of the mix the detector still makes a
  false hit of that drum at that time; "clean" = found and not absent.
Labels are used as they are (no merging of close labels), like the published numbers.

Use from Python:
    from d50 import kits
    items = kits.load_manifest("kit-reserve")
    det = kits.t6_hits(items)                 # or your own {clip id: {"kick": [s], "snare": [s], "cymbal": [s]}}
    res = kits.score(items, det, window=0.05) # res["matched"], res["false"], res["triples"]["complete"], ...

Run (from /home/user/channel4/research/drums-50kb, with /home/user/drums-data/venv/bin/python):
    python -m d50.kits jobs kit-reserve              # write the jobs file for js/extract.mjs
    python -m d50.kits score kit-reserve [DET.json]  # score T6 (or a detector output file) on one panel
    python -m d50.kits verify                        # compare T6 with every published number
`verify` checks kit-reserve, add-dev, kit-dev (scores, per-group and per-clip tables) and
add-train (clip counts and usable training comparisons); it needs the T6 cache of each panel
(/home/user/drums-data/cache/t6/kits) and writes /home/user/drums-data/cache/kits_t6_verify.json.
"""
from __future__ import annotations
import csv, json, sys
from pathlib import Path
import numpy as np
from .match import CLASSES, match, f1

DATA = Path("/home/user/drums-data")
MANIFESTS = DATA / "manifests"
T6_CACHE = DATA / "cache" / "t6" / "kits"
REPORTS = Path(__file__).resolve().parents[3] / "reports" / "listening-3.4"
CARRY = {"dry": "dry", "cymbal": "cymbal_ringing", "wash": "cymbal_ringing", "both": "cymbal_ringing", "snare": "snare"}
EPS = 1e-7  # same slack as metrics.mjs


def pair(truth, est, tol):
    """Exact port of metrics.mjs pair(): one-to-one matches in time order, as many as
    possible, and among those the smallest total |error|. Both lists must be sorted.
    Returns [(index in truth, index in est), ...]."""
    n = len(est)
    tree = [None] * (n + 1)          # Fenwick tree of the best chain ending before a detection
    empty = (0, 0.0, -1, -1, None)   # (count, cost, i, j, previous)

    def best(a, b):
        return a if b is None or a[0] > b[0] or (a[0] == b[0] and a[1] <= b[1]) else b

    def lookup(k):
        r = empty
        while k > 0:
            r = best(r, tree[k])
            k -= k & -k
        return r

    lo = hi = 0
    d = tol + EPS
    for i, a in enumerate(truth):
        while lo < n and est[lo] < a - d:
            lo += 1
        hi = max(hi, lo)
        while hi < n and est[hi] <= a + d:
            hi += 1
        for j in range(hi - 1, lo - 1, -1):  # backwards, so one label cannot match twice
            prev = lookup(j)
            r = (prev[0] + 1, prev[1] + abs(a - est[j]), i, j, prev)
            k = j + 1
            while k <= n:
                tree[k] = best(r, tree[k])
                k += k & -k
    out = []
    r = lookup(n)
    while r[0]:
        out.append((r[2], r[3]))
        r = r[4]
    return out[::-1]


def load_manifest(key):
    return json.load(open(MANIFESTS / f"{key}.json"))


def t6_hits(items, cache=T6_CACHE):
    """Saved T6 hits (js/extract.mjs output) as {clip id: {kick: [...], snare: [...], cymbal: [...]}}."""
    return {it["id"]: json.load(open(Path(cache) / (it["id"] + ".json")))["hits"] for it in items}


def write_jobs(key, path=None):
    """Jobs file for js/extract.mjs: [{id, path, raw:1}] (raw = mono float32 48 kHz file)."""
    path = Path(path or DATA / "cache" / f"{key}_jobs.json")
    jobs = [{"id": it["id"], "path": it["audio"][0]["path"], "raw": it["audio"][0]["raw48"]} for it in load_manifest(key)]
    path.write_text(json.dumps(jobs))
    return path, len(jobs)


def clip_detail(item, hits, window):
    """Match one clip. Per drum: labels, detections, {label index: matched detection time}, unmatched detections."""
    out = []
    for c in CLASSES:
        ref = sorted(e[0] for e in item["events"] if e[1] == c)
        est = sorted(float(t) for t in hits.get(c, []))
        pairs = pair(ref, est, window)
        used = {j for _, j in pairs}
        out.append(dict(ref=ref, est=est, found={i: est[j] for i, j in pairs},
                        wrong=[t for j, t in enumerate(est) if j not in used],
                        errors=[est[j] - ref[i] for i, j in pairs]))
    return out


def _triples(items, details, window):
    """Per-group results on the added strikes (port of triple/effect.mjs factorial(), the parts in the reports)."""
    groups = {}
    for it, d in zip(items, details):
        groups.setdefault(it["group"], {})[it["tags"]["mask"]] = (it, d)
    rows = []
    for name, clips in groups.items():
        if 7 not in clips:
            continue
        item, full = clips[7]
        added = item["tags"]["added"]
        assert [a["class"] for a in added] == list(CLASSES)
        # the detection time matched to each added strike in the full clip (None = missed)
        target = [full[k]["found"].get(full[k]["ref"].index(added[k]["time"])) for k in range(3)]
        found = [int(t is not None) for t in target]
        complete = int(all(found))
        row = dict(group=name, kit=item["kit"], carry=item["tags"]["carry"], found=found, complete=complete,
                   same=int(complete and len(set(target)) == 1),
                   pure=int(complete and not any(full[k]["wrong"] for k in range(3))))
        if len(clips) == 8:  # removal checks need the clip without each strike
            absent = []
            for k in range(3):
                without = clips[7 ^ (1 << k)][1][k]["wrong"]
                absent.append(int(any(abs(t - added[k]["time"]) <= window + EPS for t in without)))
            row["absent"] = absent
            row["clean"] = [found[k] * (1 - absent[k]) for k in range(3)]
            row["controlled"] = int(all(row["clean"]))
        rows.append(row)

    def total(sel):
        out = dict(groups=len(sel), found={c: sum(r["found"][k] for r in sel) for k, c in enumerate(CLASSES)},
                   complete=sum(r["complete"] for r in sel), same=sum(r["same"] for r in sel),
                   no_extra_hits=sum(r["pure"] for r in sel))
        if sel and all("clean" in r for r in sel):
            out["clean"] = {c: sum(r["clean"][k] for r in sel) for k, c in enumerate(CLASSES)}
            out["absent_false"] = {c: sum(r["absent"][k] for r in sel) for k, c in enumerate(CLASSES)}
            out["all_pass_removal"] = sum(r["controlled"] for r in sel)
        return out

    res = total(rows)
    res["by_carry"] = {name: total([r for r in rows if CARRY[r["carry"]] == name]) for name in ("dry", "cymbal_ringing", "snare")}
    res["by_kit"] = {kit: total([r for r in rows if r["kit"] == kit]) for kit in sorted({r["kit"] for r in rows})}
    res["rows"] = rows
    return res


def score(items, det, window=0.05):
    """Score detector output `det` = {clip id: {kick: [times], snare: [...], cymbal: [...]}} on manifest items.
    Returns pooled and per-drum counts, false hits in drumless clips, timing errors, and (if the items
    are overlap clips) the added-strike results under "triples". "counts" has one {drum: [tp, fp, fn]}
    per clip and "groups" the group of each clip, ready for d50.match.pool / bootstrap_f1."""
    details = [clip_detail(it, det[it["id"]], window) for it in items]
    per = {c: dict(labels=0, detected=0, matched=0, false=0, false_drumless=0, false_active=0) for c in CLASSES}
    counts, errors = [], []
    for it, d in zip(items, details):
        row = {}
        for k, c in enumerate(CLASSES):
            tp, n_ref, n_est = len(d[k]["found"]), len(d[k]["ref"]), len(d[k]["est"])
            p = per[c]
            p["labels"] += n_ref
            p["detected"] += n_est
            p["matched"] += tp
            p["false"] += n_est - tp
            p["false_active" if it["events"] else "false_drumless"] += n_est - tp
            row[c] = [tp, n_est - tp, n_ref - tp]
            errors += d[k]["errors"]
        counts.append(row)
    for p in per.values():
        p["f1"] = f1(p["matched"], p["false"], p["labels"] - p["matched"])
    res = {k: sum(p[k] for p in per.values()) for k in ("labels", "detected", "matched", "false", "false_drumless", "false_active")}
    res["missed"] = res["labels"] - res["matched"]
    res["precision"] = res["matched"] / res["detected"] if res["detected"] else 0.0
    res["recall"] = res["matched"] / res["labels"] if res["labels"] else 0.0
    res["f1"] = f1(res["matched"], res["false"], res["missed"])
    ms = 1000 * np.asarray(errors)
    res["error_ms"] = dict(mean_abs=float(np.abs(ms).mean()), median_abs=float(np.median(np.abs(ms))),
                           median_signed=float(np.median(ms)), p95_abs=float(np.quantile(np.abs(ms), .95))) if len(ms) else None
    res.update(window=window, clips=len(items), drumless_clips=sum(not it["events"] for it in items),
               seconds=sum(it["length"] for it in items), per_class=per, counts=counts,
               groups=[it["group"] for it in items], details=details)
    res["triples"] = _triples(items, details, window) if items and "added" in items[0].get("tags", {}) else None
    return res


def summary(res):
    """Short text table of one score() result."""
    t = res["triples"]
    lines = [f"+-{round(res['window'] * 1000)} ms: clips {res['clips']} (drumless {res['drumless_clips']}), labels {res['labels']}, "
             f"matched {res['matched']}, false {res['false']} (drumless clips {res['false_drumless']}, other {res['false_active']}), "
             f"precision {100 * res['precision']:.2f}%, recall {100 * res['recall']:.2f}%, F1 {100 * res['f1']:.2f}%"]
    for c, p in res["per_class"].items():
        lines.append(f"   {c:7} labels {p['labels']:5d} detected {p['detected']:5d} matched {p['matched']:5d} false {p['false']:4d} "
                     f"(drumless {p['false_drumless']}) F1 {100 * p['f1']:.2f}%")
    if t:
        def one(name, q):
            f = q["found"]
            return (f"   {name:22} groups {q['groups']:4d}: kick {f['kick']} snare {f['snare']} cymbal {f['cymbal']}, "
                    f"complete {q['complete']}, same time {q['same']}" + (f", all pass removal {q['all_pass_removal']}" if "all_pass_removal" in q else ""))
        lines.append(one("added strikes (mask 7)", t))
        lines += [one("carry " + k, q) for k, q in t["by_carry"].items()]
        lines += [one("kit " + k, q) for k, q in t["by_kit"].items()]
    return "\n".join(lines)


# ---------- checks against the published T6 ("Experiment" / "Export") numbers ----------

def _csv(name):
    return list(csv.DictReader(open(REPORTS / "scores" / name)))


def compare_with_match(items, det, window):
    """Count (clip, drum) cases where pair() and d50.match.match give a different number of matches."""
    differ = 0
    for it in items:
        for c in CLASSES:
            ref = sorted(e[0] for e in it["events"] if e[1] == c)
            est = sorted(float(t) for t in det[it["id"]].get(c, []))
            differ += len(pair(ref, est, window)) != len(match(ref, est, window))
    return differ


def verify_panel(key, checks):
    """Compare T6 on one panel with the public tables. Adds (name, measured, published) rows to `checks`."""
    items = load_manifest(key)
    det = t6_hits(items)
    fresh = key == "kit-reserve"
    add = lambda name, got, want: checks.append((f"{key} {name}", got, want))
    title = {"kick": "Kick", "snare": "Snare", "cymbal": "Cymbal"}
    # The reports give the length the detector saw (12 kHz input, whole samples).
    seen = lambda its: sum((round(it["length"] * 48000) // 4) / 12000 for it in its)
    out = {}
    for ms in (50, 25):
        res = out[ms] = score(items, det, ms / 1000)
        w = f"+-{ms}ms"
        if fresh:
            table = {r["class"]: r for r in _csv("fresh-panels.csv") if r["kit"] == "Combined" and r["variant"] == "Export" and int(r["tolerance_ms"]) == ms}
            cols = dict(labels="ref", detected="detected", matched="tp", false="fp", false_drumless="drumless_fp", false_active="active_fp")
            time_row = next(r for r in _csv("transfer-panels.csv") if r["panel"] == key and r["variant"] == "Export" and r["drum"] == "All" and int(r["tolerance_ms"]) == ms)
            want_time = dict(mean_abs=time_row["mean_abs_ms"], median_abs=time_row["median_abs_ms"], median_signed=time_row["median_signed_ms"], p95_abs=time_row["p95_abs_ms"])
            want_seconds, want_drumless = time_row["duration_s"], time_row["drumless_s"]
            pooled = "All"
        else:
            table = {r["class"]: r for r in _csv("panels.csv") if r["panel"] == key and r["model"] == "Experiment" and int(r["window_ms"]) == ms}
            cols = dict(labels="truth", detected="calls", matched="found", false="false", false_drumless="drumless_false", false_active="active_false")
            p = table["Pooled"]
            want_time = dict(mean_abs=p["mean_abs_ms"], median_abs=p["median_abs_ms"], median_signed=p["median_signed_ms"], p95_abs=p["p95_abs_ms"])
            want_seconds, want_drumless = p["seconds"], None
            pooled = "Pooled"
        add(f"{w} clips", res["clips"], int(table[pooled]["clips"]))
        for mine, theirs in cols.items():
            add(f"{w} all {mine}", res[mine], int(table[pooled][theirs]))
            for c in CLASSES:
                add(f"{w} {c} {mine}", res["per_class"][c][mine], int(table[title[c]][theirs]))
        for name, want in want_time.items():
            places = len(want.split(".")[1])
            add(f"{w} {name} error ms", round(res["error_ms"][name], places), float(want))
        if ms == 50:
            add("seconds seen by the detector", round(seen(items), len(want_seconds.split(".")[1])), float(want_seconds))
            if want_drumless:
                add("seconds of drumless clips", round(seen([it for it in items if not it["events"]]), 4), float(want_drumless))
        add(f"{w} (clip, drum) cases where d50.match.match counts differ from pair()", compare_with_match(items, det, ms / 1000), 0)

        # per clip, per drum false hits: published as new + retained in the change tables
        table_name, col = ("transfer-clips.csv", "tolerance_ms") if fresh else ("dev-changes.csv", "window_ms")
        change = [r for r in _csv(table_name) if r["panel"] == key and int(r[col]) == ms]
        assert len(change) == len(items)
        bad_fp = bad_drums = 0
        for n, (r, it, cnt) in enumerate(zip(change, items, res["counts"])):
            assert int(r["clip_1based"]) == n + 1
            bad_drums += int(r["contains_drums"]) != int(bool(it["events"]))
            bad_fp += any(int(r[c + "_new"]) + int(r[c + "_retained"]) != cnt[c][1] for c in CLASSES)
        add(f"{w} clips whose per-drum false-hit counts differ from the public per-clip table", bad_fp, 0)
        add(f"{w} clips whose drumless flag differs from the public per-clip table", bad_drums, 0)

        if fresh:
            t = res["triples"]
            strata = [r for r in _csv("fresh-strata.csv") if r["variant"] == "Export" and int(r["tolerance_ms"]) == ms]
            def want(group, levels, col):
                return sum(int(r[col]) for r in strata if r["group"] == group and r["level"] in levels)
            def block(name, q, group, levels):
                add(f"{w} {name} groups", q["groups"], want(group, levels, "n"))
                for c, col in zip(CLASSES, "ksc"):
                    add(f"{w} {name} added {c} found", q["found"][c], want(group, levels, col))
                add(f"{w} {name} complete triples", q["complete"], want(group, levels, "all"))
                add(f"{w} {name} same timestamp", q["same"], want(group, levels, "same"))
                add(f"{w} {name} all pass removal", q["all_pass_removal"], want(group, levels, "all_controlled"))
                add(f"{w} {name} complete without extra hits", q["no_extra_hits"], want(group, levels, "no_extras"))
                for c, col in zip(CLASSES, "ksc"):
                    add(f"{w} {name} clean {c}", q["clean"][c], want(group, levels, "clean_" + col))
                    add(f"{w} {name} absent false {c}", q["absent_false"][c], want(group, levels, "absent_fp_" + col))
            block("mask-7", t, "all", ["all"])
            block("carry dry", t["by_carry"]["dry"], "carry", ["dry"])
            block("carry cymbal ringing (cymbal+wash+both)", t["by_carry"]["cymbal_ringing"], "carry", ["cymbal", "wash", "both"])
            block("carry snare", t["by_carry"]["snare"], "carry", ["snare"])
            for kit in ("drs", "muldjord"):
                block("kit " + kit, t["by_kit"][kit], "kit", [kit])
            # per-group flags
            pub = [r for r in _csv("fresh-groups.csv") if int(r["tolerance_ms"]) == ms]
            assert len(pub) == len(t["rows"])
            bad = bad_main = 0
            for r, mine in zip(pub, t["rows"]):
                assert int(r["group_1based"]) == int(mine["group"].split("/")[1]) + 1
                main = [r["export_found_" + c] for c in CLASSES] + [r["export_complete"], r["export_same"]]
                rest = [r["export_clean_" + c] for c in CLASSES] + [r["export_absent_fp_" + c] for c in CLASSES] + [r["export_controlled"], r["export_pure"]]
                my_main = mine["found"] + [mine["complete"], mine["same"]]
                my_rest = mine["clean"] + mine["absent"] + [mine["controlled"], mine["pure"]]
                bad_main += list(map(int, main)) != my_main
                bad += list(map(int, main + rest)) != my_main + my_rest
            add(f"{w} groups that differ from fresh-groups.csv (found k/s/c, complete, same)", bad_main, 0)
            add(f"{w} groups that differ from fresh-groups.csv (all 13 export columns)", bad, 0)
        else:  # development panels: only totals of the triples are public
            t = res["triples"]
            trip = next(r for r in _csv("dev-triples.csv") if r["panel"] == key and r["variant"] == "Export" and int(r["window_ms"]) == ms)
            add(f"{w} mask-7 groups", t["groups"], int(trip["groups"]))
            add(f"{w} mask-7 complete triples", t["complete"], int(trip["complete"]))
            add(f"{w} mask-7 same timestamp", t["same"], int(trip["same"]))
            add(f"{w} mask-7 complete without extra hits", t["no_extra_hits"], int(trip["clean"]))
    return out


def proposal_pairs(items, cache=T6_CACHE, near=0.023):
    """Training comparisons as counted in reports/listening-3.4/TRIPLE.md (rule of
    scripts/research/listening/triple/collection6.py): for every group, drum and mask without
    that drum, the clip without and the clip with the strike both have a T6 proposal closer
    than 23 ms to the strike time. Returns (usable comparisons, possible comparisons)."""
    slot = {}
    for it in items:
        times = np.fromfile(Path(cache) / (it["id"] + ".frames.i32"), dtype=np.int32).astype(np.float64) / 200
        near_strike = [bool(len(times)) and float(np.abs(times - a["time"]).min()) < near for a in it["tags"]["added"]]
        slot.setdefault(it["group"], {})[it["tags"]["mask"]] = near_strike
    usable = possible = 0
    for clips in slot.values():
        for k in range(3):
            for m in range(8):
                if not m & (1 << k):
                    possible += 1
                    usable += clips[m][k] and clips[m | (1 << k)][k]
    return usable, possible


def verify_train(checks, key="add-train"):
    """The training clips have no public scores; check the counts that the reports do give."""
    items = load_manifest(key)
    first = [it for it in items if it["tags"]["mask"] == 0]
    checks += [(f"{key} clips (TRIPLE.md)", len(items), 8960), (f"{key} groups (TRIPLE.md)", len(first), 1120),
               (f"{key} groups with a quiet recorded snare (TRIPLE.md)", sum(it["tags"]["added"][1]["weak"] for it in first), 445)]
    if (T6_CACHE / key).exists():
        usable, possible = proposal_pairs(items)
        checks += [(f"{key} possible single-strike comparisons (TRIPLE.md)", possible, 13440),
                   (f"{key} comparisons with a T6 proposal within 23 ms in both clips (TRIPLE.md)", usable, 12390)]
    else:
        print(f"{key}: no T6 cache, proposal check skipped")


def verify(keys=("kit-reserve", "add-dev", "kit-dev", "add-train")):
    checks, results = [], {}
    for key in keys:
        if not (MANIFESTS / f"{key}.json").exists():
            print(f"skip {key}: manifest missing")
        elif key == "add-train":
            verify_train(checks)
        elif not (T6_CACHE / key).exists():
            print(f"skip {key}: T6 cache missing")
        else:
            results[key] = verify_panel(key, checks)
            for ms in (50, 25):
                print(f"== {key} T6\n" + summary(results[key][ms]))
    if "kit-reserve" in results:  # the headline numbers of reports/listening-3.4/TRANSFER.md, typed in by hand
        r, t = results["kit-reserve"][50], results["kit-reserve"][50]["triples"]
        c = t["by_carry"]
        head = [("clips", r["clips"], 3072), ("labels", r["labels"], 6984), ("matched hits", r["matched"], 4776),
                ("false alarms", r["false"], 799), ("false alarms in drumless clips", r["false_drumless"], 36),
                ("drumless clips", r["drumless_clips"], 140), ("false alarms elsewhere", r["false_active"], 763),
                ("mask-7 clips", t["groups"], 384), ("added kick matched", t["found"]["kick"], 320),
                ("added snare matched", t["found"]["snare"], 160), ("added cymbal matched", t["found"]["cymbal"], 194),
                ("complete triples", t["complete"], 73), ("same timestamp", t["same"], 26),
                ("dry: complete", c["dry"]["complete"], 48), ("dry: groups", c["dry"]["groups"], 140),
                ("cymbal ringing: complete", c["cymbal_ringing"]["complete"], 15), ("cymbal ringing: groups", c["cymbal_ringing"]["groups"], 204),
                ("snare ringing: complete", c["snare"]["complete"], 10), ("snare ringing: groups", c["snare"]["groups"], 40)]
        checks = [("TRANSFER.md kit-reserve +-50ms " + n, g, w) for n, g, w in head] + checks
    bad = [c for c in checks if c[1] != c[2]]
    print(f"\n{len(checks)} checks against published numbers, {len(checks) - len(bad)} match exactly, {len(bad)} differ")
    for name, got, want in checks:
        if name.startswith(("TRANSFER.md", "add-train")) or got != want:
            print(f"  {'MATCH' if got == want else 'DIFF '}  {name}: {got} (published {want})")
    out = DATA / "cache" / "kits_t6_verify.json"
    out.write_text(json.dumps([dict(name=n, measured=g, published=w, match=g == w) for n, g, w in checks], indent=1) + "\n")
    print("all checks written to", out)
    return checks


if __name__ == "__main__":
    cmd, args = (sys.argv[1] if len(sys.argv) > 1 else ""), sys.argv[2:]
    if cmd == "jobs" and args:
        print("wrote %s (%d jobs)" % write_jobs(*args[:2]))
    elif cmd == "score" and args:
        its = load_manifest(args[0])
        hits = json.load(open(args[1])) if len(args) > 1 else t6_hits(its)
        for win in (0.05, 0.025):
            print(summary(score(its, hits, win)))
    elif cmd == "verify":
        sys.exit(1 if any(g != w for _, g, w in verify(*([tuple(args)] if args else []))) else 0)
    else:
        print(__doc__)
