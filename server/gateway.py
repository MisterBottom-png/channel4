"""Private, loopback-only Channel 4 bridge. No third-party Python packages."""
import http.client
import json
import os
import re
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

JEV = "typesafe/jev-1.14"
SPEECH = "elevenlabs/eleven-flash-v2.5"
VOICE = "sarah"
MAX_AUDIO = 512 * 1024
PRICING = {"jev": "0.000000042", "speech": "0.00004"}
TACTICS = {
    "WITHHOLD": "Keep a personal detail private.",
    "DEFLECT": "Make a dry aside.",
    "BARGAIN": "Ask for help on one condition.",
    "WONDER": "Offer a quiet thought.",
}
GOALS = {
    "GUARD": {"WITHHOLD", "DEFLECT"},
    "SEEK_HELP": {"BARGAIN", "WITHHOLD", "WONDER"},
}
# Only complete, pre-reviewed readings. No substitutions from the client.
LINES = {
    "bench.open": {
        "en-US": "Night Desk. Vera here. We’ve got a new bench at the stop. What should it face?",
        "ru-RU": "Ночная служба. Это Вера. У нас на остановке новая скамейка. Куда её повернуть?",
    },
    "desk.back": {"en-US": "Vera here. Go ahead.", "ru-RU": "Это Вера. Слушаю."},
    "open.ordinary": {
        "en-US": "Quiet tonight. I’ve been peeling an orange in one long strip.",
        "ru-RU": "Сегодня тихо. Сижу чищу апельсин. Стараюсь снять кожуру одной полоской.",
    },
    "open.after": {
        "en-US": "Night Desk. It’s Vera. I’ve got time to talk.",
        "ru-RU": "Ночная служба. Это Вера. Есть время поболтать.",
    },
    "pause": {"en-US": "Take your time.", "ru-RU": "Не спеши."},
}


def unique(items):
    result = dict(items)
    if len(result) != len(items):
        raise ValueError()
    return result


def decode(raw):
    return json.loads(raw.decode("utf-8"), object_pairs_hook=unique)


def body(service, data):
    if not isinstance(data, dict):
        raise ValueError()
    provider = {"allow_fallbacks": False, "data_collection": "deny"}
    if service == "speech":
        if set(data) != {"line", "locale"}:
            raise ValueError()
        text = LINES[data["line"]][data["locale"]]
        return {
            "model": SPEECH, "input": text, "voice": VOICE, "response_format": "mp3",
            "provider": {**provider, "only": ["elevenlabs"]},
        }
    if service != "jev" or set(data) != {"goal", "allowed"}:
        raise ValueError()
    goal, moves = data["goal"], data["allowed"]
    if (not isinstance(moves, list) or not 2 <= len(moves) <= 3
            or len(moves) != len(set(moves)) or not set(moves) <= GOALS[goal]):
        raise ValueError()
    return {
        "model": JEV,
        "provider": {**provider, "only": ["typesafe/zdr"], "zdr": True},
        "state": {"night_clerk_goal": goal},
        "questions": {"tactic": {
            "type": "choice", "instructions": "Choose the fictional night clerk's next tactic.",
            "criteria": {k: TACTICS[k] for k in moves},
        }},
    }


class Provider:
    """Only these fixed upstream paths are reachable. No redirects, retries or request logging."""
    def __init__(self, key, connect=None):
        self.key = key
        self.connect = connect or (lambda: http.client.HTTPSConnection("openrouter.ai", timeout=1.8))

    def request(self, path, payload=None):
        conn = self.connect()
        audio = path == "/api/v1/audio/speech"
        try:
            if payload is None:  # Public metadata checks need no credentials.
                conn.request("GET", path)
            else:
                conn.request("POST", path, json.dumps(payload).encode(), {
                    "Authorization": "Bearer " + self.key, "Content-Type": "application/json",
                })
            response = conn.getresponse()
            if response.status != 200:
                raise OSError()
            limit = MAX_AUDIO if audio else 128 * 1024
            data = response.read(limit + 1)
            if len(data) > limit:
                raise ValueError()
            if audio:
                if (response.headers.get_content_type() != "audio/mpeg" or len(data) < 4
                        or not (data.startswith(b"ID3") or data[0] == 255 and data[1] & 224 == 224)):
                    raise ValueError()
                return data
            return decode(data)
        finally:
            conn.close()

    def verify(self, service):
        audio = service == "speech"
        model, tag = (SPEECH, "elevenlabs") if audio else (JEV, "typesafe/zdr")
        info = self.request(f"/api/v1/models/{model}/endpoints")["data"]
        if info["id"] != model or ("speech" if audio else "decisions") not in info["architecture"]["output_modalities"]:
            return False
        prices = {"prompt": PRICING[service], "completion": "0", "discount": 0}
        if not any(row["tag"] == tag and row["model_id"] == model and row["status"] == 0
                   and row["pricing"] == prices for row in info["endpoints"]):
            return False
        if not audio:
            return True
        listing = self.request(f"/api/v1/audio/speech/models/{model}")
        return listing["id"] == model and any(
            row["provider_slug"] == tag and mode["type"] == "speech"
            and VOICE in mode["supported_parameters"]["voice"]["values"]
            and "mp3" in mode["supported_parameters"]["response_format"]["values"]
            for row in listing["endpoints"] for mode in row["output_modalities"]
        )

    def generate(self, service, payload):
        if service == "speech":
            return self.request("/api/v1/audio/speech", payload)
        result = self.request("/api/alpha/decisions", payload)
        answer = result["answers"]["tactic"]
        if (result["provider"] != "TypeSafe" or not re.fullmatch(re.escape(JEV) + r"(?:-\d{8})?", result["model"])
                or answer["type"] != "choice"
                or answer["choice"] not in payload["questions"]["tactic"]["criteria"]):
            raise ValueError()
        return answer["choice"].encode()


class Gate:
    """External operator approval AND fresh metadata are required for each service."""
    def __init__(self, service, provider, env):
        self.service = service
        self.provider = provider
        self.enabled = bool(provider.key and env.get("ENABLE_" + service.upper()) == "1"
                            and env.get(service.upper() + "_APPROVED_RATE") == PRICING[service])
        self.lock = threading.Lock()
        self.valid_until = self.blocked_until = self.reset_at = 0

    def serve(self, payload):
        if not self.enabled or not self.lock.acquire(blocking=False):
            return None
        try:
            now = time.monotonic()
            if now >= self.reset_at:
                self.remaining = 60 if self.service == "jev" else 120
                self.reset_at = now + 3600
            if now < self.blocked_until or not self.remaining:
                return None
            if now >= self.valid_until:
                if not self.provider.verify(self.service):
                    raise ValueError()
                self.valid_until = now + 300
            if payload is None:
                return b"ready"
            self.remaining -= 1
            return self.provider.generate(self.service, payload)
        except Exception:
            self.blocked_until = time.monotonic() + 60
            return None
        finally:
            self.lock.release()


class Handler(BaseHTTPRequestHandler):
    timeout = 3

    def log_message(self, *_):
        pass

    def reply(self, status, result=b"", mime="text/plain"):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(result)))
        self.end_headers()
        self.wfile.write(result)

    def do_GET(self):
        if self.path not in ("/jev/status", "/speech/status"):
            return self.reply(404)
        result = self.server.gates[self.path.split("/")[1]].serve(None)
        if result:
            self.reply(200, result)
        else:
            self.reply(503)

    def do_POST(self):
        if self.path not in ("/jev", "/speech"):
            return self.reply(404)
        service = self.path[1:]
        try:
            if (self.headers.get_content_type() != "application/json"
                    or self.headers.get("Transfer-Encoding")
                    or len(self.headers.get_all("Content-Length", [])) != 1):
                raise ValueError()
            size = int(self.headers["Content-Length"])
            if not 0 < size <= 256:
                raise ValueError()
            raw = self.rfile.read(size)
            if len(raw) != size:
                raise ValueError()
            payload = body(service, decode(raw))
        except (ValueError, KeyError, TypeError):
            return self.reply(400)
        result = self.server.gates[service].serve(payload)
        if not result:
            return self.reply(503)
        self.reply(200, result, "audio/mpeg" if service == "speech" else "text/plain")


class Server(ThreadingHTTPServer):
    def __init__(self, port, provider, env):
        super().__init__(("127.0.0.1", port), Handler)
        self.gates = {k: Gate(k, provider, env) for k in PRICING}

    def handle_error(self, *_):
        pass  # Never include the request, content, credentials, or client address in logs.


if __name__ == "__main__":
    with Server(8040, Provider(os.environ.get("OPENROUTER_API_KEY", "").strip()), os.environ) as server:
        server.serve_forever()
