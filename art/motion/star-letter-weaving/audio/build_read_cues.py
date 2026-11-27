"""Render the four original S01 sound effects to mono 48 kHz WAV."""
from array import array
from hashlib import sha256
from math import exp, pi, sin
from pathlib import Path
from random import Random
import json
import sys
import wave

RATE = 48000
OUTPUT = Path(__file__).resolve().parent


def envelope(time, length, attack, release):
    return min(1, time / attack, max(0, length - time) / release)


def modal_strike(time, frequency, partials):
    return sum(
        gain * exp(-decay * time) * sin(2 * pi * frequency * ratio * time)
        for ratio, gain, decay in partials
    )


def copper_chime():
    partials = ((1, 1, 16), (2.01, 0.31, 28), (3.18, 0.19, 44), (4.13, 0.10, 65))
    notes = ((0, 392), (0.050, 493.88), (0.103, 587.33), (0.160, 739.99), (0.215, 783.99))
    for i in range(round(0.51 * RATE)):
        time = i / RATE
        harmonics = 0.0
        for onset, pitch in notes:
            local = time - onset
            if 0 <= local < 0.285:
                harmonics += modal_strike(local, pitch, partials) * envelope(local, 0.285, 0.003, 0.05)
        yield harmonics * envelope(time, 0.51, 0.003, 0.05)


def band_noise(samples, slow, fast, seed):
    rng = Random(seed)
    low = broad = 0.0
    for _ in range(samples):
        noise = rng.uniform(-1, 1)
        low += slow * (noise - low)
        broad += fast * (noise - broad)
        yield broad - low


def inhale():
    duration = 0.099
    for i, noise in enumerate(band_noise(round(duration * RATE), 0.012, 0.090, 20261126)):
        time = i / RATE
        rise = min(1, time / 0.068) ** 1.6
        yield (0.82 * noise + 0.09 * sin(2 * pi * (140 * time - 510 * time * time))) * rise * envelope(time, duration, 0.01, 0.019)


def bronze_chord():
    partials = ((1, 1, 5.8), (2.02, 0.37, 9), (2.74, 0.17, 14), (4.08, 0.105, 29), (5.29, 0.063, 46))
    duration = 0.73
    for i in range(round(duration * RATE)):
        time = i / RATE
        sound = 0.0
        for onset, gain in ((0.0, 1.0), (0.037, 0.14), (0.078, 0.07)):
            local = time - onset
            if local >= 0:
                for pitch, voice in ((130.81, 0.46), (164.81, 0.28), (196.00, 0.24)):
                    sound += voice * gain * modal_strike(local, pitch, partials) * min(1, local / 0.004)
        yield sound * envelope(time, duration, 0.004, 0.18)


def paper_foley():
    duration = 0.49
    samples = round(duration * RATE)
    grains = ((0.016, 0.06, 0.32), (0.097, 0.12, 0.95), (0.192, 0.09, 0.62),
              (0.283, 0.08, 0.47), (0.352, 0.045, 0.25), (0.426, 0.033, 0.16))
    low_band = band_noise(samples, 0.075, 0.38, 2912)
    fibres = band_noise(samples, 0.22, 0.78, 157)
    for i, (body, crisp) in enumerate(zip(low_band, fibres)):
        time = i / RATE
        rub = 0.0
        for onset, width, gain in grains:
            local = (time - onset) / width
            if 0.0 < local < 1.0:
                rub += gain * sin(pi * local) ** 1.5
        yield (body * 0.76 + crisp * 0.24) * rub * (0.82 + 0.18 * sin(2 * pi * 62 * time))


def write_cue(name, renderer, peak, description):
    samples = list(renderer())
    scale = peak * 32767 / max(abs(sample) for sample in samples)
    pcm = array("h", (round(sample * scale) for sample in samples))
    if sys.byteorder != "little":
        pcm.byteswap()
    file = OUTPUT / f"{name}.wav"
    with wave.open(str(file), "wb") as sound:
        sound.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        sound.writeframes(pcm.tobytes())
    return {
        "file": file.name, "durationSeconds": round(len(samples) / RATE, 3), "description": description,
        "sha256": sha256(file.read_bytes()).hexdigest(),
    }


if __name__ == "__main__":
    tracks = (
        ("seam_chime", copper_chime, 0.67, "五音递增铜片琴，短击与金属余韵"),
        ("gather_breath", inhale, 0.54, "星风吸气，末端留静默后再入铜钟"),
        ("seal_resonance", bronze_chord, 0.74, "低音铜钟三和弦与自然衰减"),
        ("paper_foley", paper_foley, 0.60, "分段颗粒摩擦模拟纸纤维抽动"),
    )
    manifest = {"source": "build_read_cues.py", "format": "48 kHz mono PCM16",
                "assets": [write_cue(*track) for track in tracks]}
    (OUTPUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
