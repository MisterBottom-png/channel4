"""Validate the Channel 4 creative handoff using only the standard library."""
import hashlib
import json
from pathlib import Path
import struct
import sys

ROOT = Path(__file__).resolve().parents[1]


def read_json(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def check_art():
    art = ROOT / "art"
    assets = read_json("art/manifest.json")["assets"]
    ids = {asset["id"] for asset in assets}
    require(assets and len(ids) == len(assets), "Missing or duplicate artwork IDs")
    for asset in assets:
        path = art / asset["path"]
        data = path.read_bytes()
        require(data.startswith(b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR"), f"{path}: invalid PNG header")
        size = list(struct.unpack(">II", data[16:24]))
        require(size == asset["pixels"], f"{path}: unexpected dimensions {size}")
        require(hashlib.sha256(data).hexdigest() == asset["sha256"], f"{path}: SHA-256 mismatch")
        require(set(asset["references"]) <= ids, f"{path}: unknown reference")
        if asset["kind"] != "material":
            for lang in ("en", "ru"):
                require(asset["alt"][lang].strip(), f"{path}: empty {lang} caption")
    print(f"Verified {len(assets)} artwork files")


def check_turns():
    cases = read_json("tests/turns.json")["cases"]
    seen = set()
    locales = set()
    for case in cases:
        key = case["id"]
        require(key and key not in seen, f"Empty or duplicate case ID: {key}")
        seen.add(key)
        locales.add(case["locale"])
        require(case["utterance"].strip() and case["expected"].strip(), f"{key}: incomplete case")
        require(type(case["allowChange"]) is bool, f"{key}: allowChange must be boolean")
        if case["allowChange"]:
            require(case["expected"] == "accept" and case["pendingOffer"],
                    f"{key}: changes require acceptance of an active offer")
    require({"en-US", "ru-RU"} <= locales, "Both English and Russian cases are required")
    print(f"Validated {len(cases)} dialogue fixtures")


if __name__ == "__main__":
    try:
        check_art()
        check_turns()
    except (OSError, KeyError, TypeError, ValueError, struct.error) as error:
        sys.exit(f"Handoff check failed: {error}")
