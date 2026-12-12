#!/usr/bin/env python3
"""Check physical Galaxy S25 release-to-audible-word observations. No content logs."""
import argparse
import csv
import math
import statistics
import sys
from itertools import product
from pathlib import Path

GROUPS = list(product(("en-US", "ru-RU"), ("speaker", "buds")))
COLUMNS = ["locale", "route", "turn", "start", "mode", "result", "release_ms", "word_ms"]
REQUIRED = 30


def make_template(path):
    with path.open("x", encoding="utf-8", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(COLUMNS)
        for locale, route in GROUPS:
            for number in range(1, REQUIRED + 1):
                writer.writerow([locale, route, number, "", "", "", "", ""])


def timestamp(value):
    ms = float(value)
    if not math.isfinite(ms) or ms < 0:
        raise ValueError("use finite, nonnegative timestamps in milliseconds")
    return ms


def read_rows(stream):
    rows = csv.DictReader(stream)
    if rows.fieldnames != COLUMNS:
        raise ValueError(f"expected a header of {','.join(COLUMNS)}")
    seen = set()
    groups = {pair: [] for pair in GROUPS}
    for row in rows:
        try:
            if None in row or None in row.values():
                raise ValueError("wrong number of columns")
            pair = (row["locale"], row["route"])
            key = (*pair, int(row["turn"]))
            if pair not in groups or key[-1] < 1:
                raise ValueError("invalid locale, route or turn")
            if key in seen:
                raise ValueError("duplicate turn")
            seen.add(key)
            if row["start"] not in ("warm", "cold") or row["mode"] not in ("normal", "reduced"):
                raise ValueError("start must be warm/cold and mode must be normal/reduced")
            release = timestamp(row["release_ms"])
            if row["result"] == "spoken":
                delay = timestamp(row["word_ms"]) - release
                if delay <= 0:
                    raise ValueError("first audible word must follow release")
            elif row["result"] == "failed" and row["word_ms"] == "":
                delay = None
            else:
                raise ValueError("mark spoken with a word timestamp, or failed with a blank")
            groups[pair].append((row["start"], row["mode"], delay))
        except ValueError as error:
            raise ValueError(f"row {rows.line_num} — {error}") from error
    return groups


def metrics(delays):
    return statistics.median(delays), sorted(delays)[math.ceil(len(delays) * .95) - 1]


def report(groups):
    passed = True
    for (locale, route), records in groups.items():
        print(f"{locale} {route} ({len(records)} attempts)")
        for start, mode in product(("warm", "cold"), ("normal", "reduced")):
            samples = [ms for s, m, ms in records if (s, m) == (start, mode)]
            spoken = [ms for ms in samples if ms is not None]
            main = (start, mode) == ("warm", "normal")
            if not main and not samples:
                continue
            line = f"  {start} {mode}  spoken {len(spoken)}  failed {len(samples) - len(spoken)}"
            if spoken:
                median, p95 = metrics(spoken)
                line += f"  median {median:g} ms  p95 {p95:g} ms"
            if main:
                if len(spoken) < REQUIRED:
                    line += "  INCOMPLETE"
                    passed = False
                elif median > 4000 or p95 > 8000:
                    line += "  MISSED"
                    passed = False
                else:
                    line += "  MET"
            print(line)
    return passed


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--init", action="store_true", help="create a blank 120-turn form")
    parser.add_argument("path", type=Path)
    args = parser.parse_args()
    try:
        if args.init:
            make_template(args.path)
            return 0
        with args.path.open(encoding="utf-8-sig", newline="") as stream:
            return 0 if report(read_rows(stream)) else 1
    except (OSError, ValueError, csv.Error) as error:
        print(error, file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
