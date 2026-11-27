"""Render the original Godot takeoff sound cues as one mono PCM timeline."""

from array import array
from math import exp, pi, sin
from pathlib import Path
from random import Random
from wave import open as open_wave
import sys

RATE = 24000
DURATION = 2.75
TAU = 2 * pi
samples = [0.0] * round(RATE * DURATION)
rng = Random(185)


def mix(at, duration, sound):
    start = round(at * RATE)
    for i in range(min(round(duration * RATE), len(samples) - start)):
        t = i / RATE
        edge = min(1.0, t / 0.008, (duration - t) / 0.035)
        samples[start + i] += edge * sound(t)


def bell(at, duration, hz, gain, decay):
    mix(at, duration, lambda t: gain * exp(-t * decay) *
        (sin(TAU * hz * t) + 0.20 * sin(TAU * hz * 2.16 * t)))


def latch(t):
    return 0.21 * exp(-t * 39) * (
        0.65 * sin(TAU * 222 * t) + 0.38 * sin(TAU * 669 * t) + 0.41 * rng.uniform(-1, 1))


def engine(whoosh):
    low = 0.0
    previous = 0.0

    def sound(t):
        nonlocal low, previous
        white = rng.uniform(-1, 1)
        low += (white - low) * (0.10 if whoosh else 0.19)
        hiss = white - previous
        previous = white
        if whoosh:
            envelope = exp(-t * 2.7) * min(1.0, t / 0.065)
            return envelope * (0.37 * low + 0.09 * sin(TAU * (95 * t + 23 * t * t)) + 0.026 * hiss)
        envelope = min(1.0, t / 0.065) * (1.0 + 0.10 * sin(TAU * 14 * t))
        return envelope * (0.12 * low + 0.073 * sin(TAU * (76 * t + 18 * t * t)) + 0.030 * hiss)

    return sound


# Bright, plucked arrival chord, then a mechanical latch, steam, lift and distant bell.
for spacing, frequency, gain in [(0.00, 392.00, 0.12), (0.027, 493.88, 0.10), (0.055, 587.33, 0.09)]:
    bell(0.05 + spacing, 0.29, frequency, gain, 11.5)
mix(0.70, 0.12, latch)
mix(0.78, 0.39, engine(False))
mix(1.15, 0.78, engine(True))
bell(2.50, 0.25, 1046.5, 0.090, 8.0)

pcm = array("h", (round(max(-1.0, min(1.0, sample)) * 32767) for sample in samples))
if sys.byteorder != "little":
    pcm.byteswap()
with open_wave(str(Path(__file__).with_name("takeoff.wav")), "wb") as track:
    track.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
    track.writeframes(pcm.tobytes())
