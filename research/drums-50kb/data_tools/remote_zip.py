"""Read single files out of a very large zip on a web server, using HTTP range requests.

Used for E-GMD (96 GB zip, CC BY 4.0) so that only the chosen performances are downloaded.
Usage as a library: z = open_remote_zip(url); z.namelist(); z.read(name)
"""
from __future__ import annotations
import io, subprocess, zipfile


class RangeFile(io.RawIOBase):
    """A read-only, seekable file backed by HTTP range requests (via curl, so the proxy settings apply)."""

    def __init__(self, url, block=1 << 20):
        self.url = url
        self.pos = 0
        self.block = block
        head = subprocess.run(["curl", "-sI", "-L", "--max-time", "60", url], capture_output=True, text=True, check=True).stdout
        size = [l.split(":")[1].strip() for l in head.splitlines() if l.lower().startswith("content-length")]
        self.size = int(size[-1])
        self.cache = {}

    def seekable(self):
        return True

    def readable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else self.pos + off if whence == 1 else self.size + off
        return self.pos

    def _fetch(self, a, b):
        for attempt in range(5):
            r = subprocess.run(["curl", "-s", "-L", "--max-time", "600", "-r", f"{a}-{b - 1}", self.url], capture_output=True)
            if r.returncode == 0 and len(r.stdout) == b - a:
                return r.stdout
        raise IOError(f"range {a}-{b} failed")

    def read(self, n=-1):
        if n < 0:
            n = self.size - self.pos
        n = min(n, self.size - self.pos)
        if n <= 0:
            return b""
        if n >= self.block:
            data = self._fetch(self.pos, self.pos + n)
        else:
            k = self.pos // self.block
            if k not in self.cache:
                if len(self.cache) > 64:
                    self.cache.clear()
                self.cache[k] = self._fetch(k * self.block, min(self.size, (k + 1) * self.block))
            chunk = self.cache[k]
            o = self.pos - k * self.block
            data = chunk[o:o + n]
            if len(data) < n:
                self.pos += len(data)
                return data + self.read(n - len(data))
        self.pos += len(data)
        return data

    def readinto(self, b):
        data = self.read(len(b))
        b[:len(data)] = data
        return len(data)


def open_remote_zip(url):
    f = RangeFile(url)
    # the central directory sits at the end; fetch the last 16 MB in one go so listing is quick
    tail = 16 << 20
    start = max(0, f.size - tail)
    blob = f._fetch(start, f.size)
    for k in range(start // f.block, (f.size - 1) // f.block + 1):
        a = k * f.block
        if a >= start:
            f.cache[k] = blob[a - start:a - start + f.block]
    return zipfile.ZipFile(io.BufferedReader(f, buffer_size=1 << 20))
