#!/usr/bin/env python3
"""Check the signed default installation package itself, including merged permissions."""
import hashlib
import io
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import wave
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
APK = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "app/build/outputs/apk/debug/app-debug.apk"
SDK = Path(os.environ.get("ANDROID_HOME") or os.environ["ANDROID_SDK_ROOT"]) / "build-tools/35.0.0"


def require(condition, message):
    if not condition:
        raise SystemExit(message)


subprocess.run([SDK / "apksigner", "verify", APK], check=True)
manifest = subprocess.check_output([SDK / "aapt", "dump", "permissions", APK], text=True)
permissions = set(re.findall(r"uses-permission[^:]*: name='([^']+)'", manifest))
allowed = {"android.permission.RECORD_AUDIO", "com.google.android.apps.aicore.service.BIND_SERVICE",
           "dev.bellwick.channel4.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"}
require(permissions == allowed, f"Unexpected permission set {permissions}")
xml = subprocess.check_output([SDK / "aapt", "dump", "xmltree", APK, "AndroidManifest.xml"], text=True)
for field in ["allowBackup", "usesCleartextTraffic"]:
    require(re.search(rf"android:{field}.*\(type 0x12\)0x0\b", xml), f"{field} must be false")
with ZipFile(APK) as archive:
    require(archive.testzip() is None, "Damaged installation package")
    paths = archive.namelist()
    require(not any("masters/" in p or p.endswith((".jks", ".keystore", ".env")) for p in paths),
            "Private files or source masters present")
    art = json.loads((ROOT / "art/manifest.json").read_text())["assets"]
    for row in art:
        name = row["id"] + ".webp"
        packaged = [p for p in paths if p.endswith("/" + name)]
        original = (ROOT / "app/src/main/res/drawable-nodpi" / name).read_bytes()
        require(len(packaged) == 1 and archive.read(packaged[0]) == original, f"Missing or changed {name}")
    cues = "weather transit notices desk relay clicks chime pencil radiator".split()
    for name in cues:
        with wave.open(io.BytesIO(archive.read("res/raw/" + name + ".wav"))) as stream:
            require(stream.getnchannels() == 1 and stream.getnframes() > 0, f"Invalid mono cue {name}")
    for path in paths:
        if path.endswith(".dex"):
            require(b"sk-or-v1-" not in archive.read(path), "Potential provider key found")
print(f"Verified signature, offline permissions, backup exclusions, {len(art)} pictures and {len(cues)} mono sounds")
print(hashlib.sha256(APK.read_bytes()).hexdigest(), APK)
