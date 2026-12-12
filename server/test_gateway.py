"""Both hops are real loopback HTTP. Only synthetic requests are retained, in memory."""
import contextlib
import http.client
import io
import json
import re
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import gateway as gw


class Stub(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def send(self, value, mime="application/json", status=200):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.end_headers()
        self.wfile.write(value if isinstance(value, bytes) else json.dumps(value).encode())

    def do_GET(self):
        self.server.requests.append((self.path, None, "Authorization" in self.headers))
        if self.path == f"/api/v1/audio/speech/models/{gw.SPEECH}":
            self.send({"id": gw.SPEECH, "endpoints": [{
                "provider_slug": "elevenlabs", "output_modalities": [{"type": "speech",
                    "supported_parameters": {"voice": {"values": [self.server.voice]},
                                             "response_format": {"values": ["mp3"]}}}],
            }]})
            return
        if self.path == f"/api/v1/models/{gw.JEV}/endpoints":
            model, slug, mode, price = gw.JEV, "typesafe/zdr", "decisions", "0.000000042"
        elif self.path == f"/api/v1/models/{gw.SPEECH}/endpoints":
            model, slug, mode, price = gw.SPEECH, "elevenlabs", "speech", "0.00004"
        else:
            return self.send({}, status=404)
        self.send({"data": {"id": model, "architecture": {"output_modalities": [mode]},
                            "endpoints": [{
                                "model_id": model, "tag": slug, "status": self.server.status,
                                "pricing": {"prompt": self.server.price or price,
                                            "completion": "0", "discount": 0},
                            }]}})

    def do_POST(self):
        data = gw.decode(self.rfile.read(int(self.headers["Content-Length"])))
        self.server.requests.append((self.path, data, "Authorization" in self.headers))
        if self.path == "/api/alpha/decisions":
            self.send({"provider": "TypeSafe", "model": gw.JEV + "-20261014",
                       "answers": {"tactic": {"type": "choice", "choice": self.server.choice}}},
                      status=self.server.http_status)
        elif self.path == "/api/v1/audio/speech":
            self.send(self.server.audio, "audio/mpeg")
        else:
            self.send({}, status=404)


def background(server):
    threading.Thread(target=lambda: server.serve_forever(0.01), daemon=True).start()
    return server


GUARD = {"goal": "GUARD", "allowed": ["WITHHOLD", "DEFLECT"]}
SAY = {"line": "bench.open", "locale": "ru-RU"}


class GatewayTest(unittest.TestCase):
    def setUp(self):
        self.stub = background(ThreadingHTTPServer(("127.0.0.1", 0), Stub))
        self.stub.requests = []
        self.stub.status = 0
        self.stub.price = None
        self.stub.http_status = 200
        self.stub.voice = "sarah"
        self.stub.choice = "DEFLECT"
        self.stub.audio = b"ID3synthetic"
        self.addCleanup(self.stop, self.stub)

    def start(self, *services, key="synthetic", approved=True):
        settings = {}
        for name in services:
            settings["ENABLE_" + name.upper()] = "1"
            if approved:
                settings[name.upper() + "_APPROVED_RATE"] = gw.PRICING[name]
        provider = gw.Provider(key, lambda: http.client.HTTPConnection(*self.stub.server_address, timeout=1))
        self.api = background(gw.Server(0, provider, settings))
        self.addCleanup(self.stop, self.api)

    @staticmethod
    def stop(server):
        server.shutdown()
        server.server_close()

    def request(self, path, body=None):
        conn = http.client.HTTPConnection(*self.api.server_address, timeout=2)
        try:
            if body is None:
                conn.request("GET", path)
            else:
                raw = body if isinstance(body, bytes) else json.dumps(body).encode()
                conn.request("POST", path, raw, {"Content-Type": "application/json"})
            result = conn.getresponse()
            return result.status, result.read()
        finally:
            conn.close()

    def test_requires_explicit_activation_key_and_rate(self):
        self.start()
        self.assertEqual(self.request("/jev/status"), (503, b""))
        self.assertEqual(self.request("/speech", SAY), (503, b""))
        self.start("jev", "speech", key="")
        self.assertEqual(self.request("/jev", GUARD), (503, b""))
        self.assertEqual(self.request("/speech/status"), (503, b""))
        self.start("jev", "speech", approved=False)
        self.assertEqual(self.request("/jev", GUARD), (503, b""))
        self.assertEqual(self.request("/speech", SAY), (503, b""))
        self.assertEqual(self.stub.requests, [])

    def test_jev_only(self):
        self.start("jev")
        self.assertEqual(self.request("/speech/status"), (503, b""))
        self.assertEqual(self.request("/jev/status"), (200, b"ready"))
        self.assertEqual(self.request("/jev", GUARD), (200, b"DEFLECT"))
        metadata, post = self.stub.requests
        self.assertEqual(metadata, (f"/api/v1/models/{gw.JEV}/endpoints", None, False))
        path, data, auth = post
        self.assertEqual(path, "/api/alpha/decisions")
        self.assertTrue(auth)
        self.assertEqual(set(data), {"model", "state", "questions", "provider"})
        self.assertEqual(data["model"], "typesafe/jev-1.14")
        self.assertEqual(data["state"], {"night_clerk_goal": "GUARD"})
        self.assertEqual(set(data["questions"]), {"tactic"})
        self.assertEqual(set(data["questions"]["tactic"]["criteria"]), set(GUARD["allowed"]))
        self.assertEqual(data["questions"]["tactic"]["type"], "choice")
        self.assertTrue(data["provider"]["zdr"])
        self.assertNotIn("synthetic", str(data))

    def test_authored_speech_only(self):
        self.start("speech")
        self.assertEqual(self.request("/jev", GUARD), (503, b""))
        self.assertEqual(self.request("/speech/status"), (200, b"ready"))
        self.assertEqual(self.request("/speech", SAY), (200, self.stub.audio))
        meta, voices, post = self.stub.requests
        self.assertEqual(meta, (f"/api/v1/models/{gw.SPEECH}/endpoints", None, False))
        self.assertEqual(voices, (f"/api/v1/audio/speech/models/{gw.SPEECH}", None, False))
        path, data, auth = post
        self.assertEqual(path, "/api/v1/audio/speech")
        self.assertTrue(auth)
        self.assertEqual(set(data), {"model", "input", "voice", "provider", "response_format"})
        self.assertEqual(data["input"], gw.LINES["bench.open"]["ru-RU"])
        self.assertEqual(data["model"], "elevenlabs/eleven-flash-v2.5")
        self.assertEqual(data["voice"], "sarah")
        self.assertEqual(data["response_format"], "mp3")
        self.assertEqual(data["provider"]["data_collection"], "deny")

    def test_rejects_private_or_unrecognized_input_without_logging(self):
        self.start("jev", "speech")
        logs = io.StringIO()
        with contextlib.redirect_stderr(logs), contextlib.redirect_stdout(logs):
            for bad in [{"line": "notebook.quote", "locale": "en-US"}, {**SAY, "memory": "private"},
                        {**SAY, "locale": "private"}, {**SAY, "line": "generated"},
                        b'{"line":"private","line":"pause","locale":"en-US"}', b"a" * 257]:
                self.assertEqual(self.request("/speech", bad), (400, b""))
            for bad in [{**GUARD, "input": "private"}, {**GUARD, "allowed": ["WITHHOLD", "ADMIT"]},
                        {**GUARD, "goal": "private"}, {"goal": "GUARD", "allowed": ["DEFLECT"]}]:
                self.assertEqual(self.request("/jev", bad), (400, b""))
        self.assertEqual(logs.getvalue(), "")
        self.assertEqual(self.stub.requests, [])

    def test_changed_price_provider_or_voice_blocks_activation(self):
        self.start("jev", "speech")
        self.stub.price = "0.008"
        self.assertEqual(self.request("/jev", GUARD), (503, b""))
        self.stub.price = None
        self.stub.voice = "other"
        self.assertEqual(self.request("/speech", SAY), (503, b""))
        self.start("jev")
        self.stub.status = 1
        self.assertEqual(self.request("/jev", GUARD), (503, b""))
        self.assertTrue(all(payload is None for _, payload, _ in self.stub.requests))

    def test_out_of_set_choice_and_bad_audio_never_pass(self):
        self.start("jev", "speech")
        self.stub.choice = "BARGAIN"
        self.assertEqual(self.request("/jev", GUARD), (503, b""))
        self.stub.audio = b"plain prose"
        self.assertEqual(self.request("/speech", SAY), (503, b""))

    def test_429_blocks_further_attempts_independently(self):
        self.start("jev", "speech")
        self.stub.http_status = 429
        self.assertEqual(self.request("/jev", GUARD), (503, b""))
        self.assertEqual(self.request("/jev", GUARD), (503, b""))
        self.assertEqual(len(self.stub.requests), 2)
        self.assertEqual(self.request("/speech", SAY), (200, self.stub.audio))
        self.api.gates["speech"].remaining = 0
        self.assertEqual(self.request("/speech", SAY), (503, b""))

    def test_catalogue_still_matches_reviewed_readings(self):
        root = Path(__file__).resolve().parents[1]
        directory = root / "rules/src/main/kotlin/bellwick/content"
        lines = {}
        for path in directory.glob("*.kt"):
            for name, en, ru in re.findall(r'say\("([^"]+)",\s*"([^"]+)",\s*"([^"]+)"\)', path.read_text()):
                lines[name] = {"en-US": en, "ru-RU": ru}
        for name, texts in gw.LINES.items():
            self.assertEqual(texts, lines[name])
        client = (root / "app/src/main/java/bellwick/dialogue/OptionalServices.kt").read_text()
        approved = re.search(r"private val approved = setOf\(([^)]+)\)", client).group(1)
        self.assertEqual(set(gw.LINES), set(re.findall(r'"([^"]+)"', approved)))
