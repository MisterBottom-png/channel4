#!/usr/bin/env python3
"""Render Channel 4's original foley, interval signals and seamless radiator bed."""
import array
import math
import random
import sys
import wave
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "app/src/main/res/raw"
RATE = 24000
TAU = math.tau


def blank(seconds):
    return [0.] * round(seconds * RATE)


def ring(track, start, hz, decay, gain, attack=.0008):
    # A damped resonator with a soft attack. Leave the long tail in the mix.
    offset = round(start * RATE)
    for i in range(min(round(8 * decay * RATE), len(track) - offset)):
        t = i / RATE
        track[offset + i] += (gain * math.sin(TAU * hz * t) * math.exp(-t / decay)
                              * min(1., t / attack))


def friction(track, start, length, gain, cutoff, decay=None):
    rng = random.Random(round(RATE * (start + length)))
    low = high = 0.
    offset = round(start * RATE)
    a = 1 - math.exp(-TAU * cutoff / RATE)
    for i in range(round(length * RATE)):
        low += a * (rng.uniform(-1, 1) - low)
        high += .016 * (low - high)
        t = i / RATE
        track[offset + i] += (gain * (low - high) * min(1, t * 2400, (length - t) * 90)
                              * (math.exp(-t / decay) if decay else 1.))


def save(name, track, peak):
    fade = 180
    for i in range(fade):
        track[-1 - i] *= i / fade
    scale = peak * 32767 / max(map(abs, track))
    pcm = array.array('h', (round(sample * scale) for sample in track))
    if sys.byteorder != "little":
        pcm.byteswap()
    with wave.open(str(OUT / (name + ".wav")), "wb") as file:
        file.setparams((1, 2, RATE, 0, "NONE", "NONE"))
        file.writeframes(pcm.tobytes())


def switch(track, t, pitch):
    # A sprung leaf, the body of the box and a rebounding contact.
    friction(track, t, .033, 1, 5700, .003)
    ring(track, t, 2390 * pitch, .005, .42)
    ring(track, t, 624 * pitch, .011, .67)
    ring(track, t + .004, 232 * pitch, .022, .50)
    friction(track, t + .013, .023, .36, 3300, .004)


def render():
    OUT.mkdir(parents=True, exist_ok=True)
    relay = blank(.19)
    switch(relay, 0, .79)
    friction(relay, .008, .135, .37, 2600, .033)
    save("relay", relay, .60)

    clicks = blank(.28)
    switch(clicks, 0, 1.08)
    switch(clicks, .152, 1.18)
    save("clicks", clicks, .53)

    chime = blank(1.02)
    for t, note in [(0, 659.25), (.14, 987.77)]:
        for harmonic, decay, strength in [(1, .24, 1), (2.01, .096, .34), (2.77, .05, .13)]:
            ring(chime, t, note * harmonic, decay, strength, .004)
    save("chime", chime, .34)

    # Six-sided pencil. Each flat lands further apart as it slows.
    pencil = blank(1.42)
    friction(pencil, 0, .79, .17, 1870)
    for n, t in enumerate([0, .047, .097, .151, .210, .276, .352, .439, .538, .652, .79]):
        strength = 1 - n * .046
        ring(pencil, t, 473 - 2 * n, .017, strength * .57)
        ring(pencil, t, 1341 + 8 * n, .009, strength * .29)
        friction(pencil, t, .039, strength * .53, 4200, .008)
    for t, gain in [(1.116, 1.), (1.14, .72), (1.24, .45), (1.30, .21)]:
        ring(pencil, t, 282, .024, gain * .46)
        ring(pencil, t, 1773, .011, gain * .33)
        friction(pencil, t, .039, gain, 5100, .006)
    save("pencil", pencil, .49)

    for name, notes in {
        "weather": (659.25, 830.61), "transit": (739.99, 493.88),
        "notices": (554.37, 554.37), "desk": (415.30, 329.63),
    }.items():
        track = blank(.45)
        friction(track, 0, .084, .47, 2350, .023)
        for t, note in zip((.015, .142), notes):
            ring(track, t, note, .084, .73, .010)
            ring(track, t, 2.003 * note, .033, .25, .005)
            ring(track, t, 3 * note, .030, .08, .003)
        save(name, track, .28)

    # Slow hot-water rush and pipe expansion on a 16 s mono loop.
    radiator = blank(16)
    friction(radiator, 0, 16, .43, 560)
    friction(radiator, 0, 16, .047, 3800)
    for i, x in enumerate(radiator):
        t = i / RATE
        envelope = min(1., t * 3, (16 - t) * 3)
        radiator[i] = envelope * (
            x * (.73 + .18 * math.sin(TAU * t * .125))
            + .042 * math.sin(TAU * t * 100) + .014 * math.sin(TAU * t * 199.875))
    for t in (3.4, 3.76, 11.2):
        ring(radiator, t, 534, .048, .17)
        ring(radiator, t, 1473, .026, .089)
    save("radiator", radiator, .115)


if __name__ == "__main__":
    render()
