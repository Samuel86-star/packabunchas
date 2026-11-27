"""Original deterministic stone/wood/brass/steam synthesis, BW-M-05; stdlib only."""
from array import array
from hashlib import sha256
from math import exp, log10, pi, sin, sqrt
from pathlib import Path
from random import Random
import json
import sys
import wave

RATE = 48000
OUTPUT = Path(__file__).resolve().parent


def resonance(t, pitch, decay, brass=False):
    if t < 0:
        return 0.0
    partials = ((1, 1), (2.71, .19), (4.08, .07)) if brass else ((1, 1), (1.59, .23), (2.14, .09))
    return min(1, t / .0015) * sum(gain * exp(-decay * (1 + i * .6) * t) * sin(2 * pi * pitch * ratio * t)
                                  for i, (ratio, gain) in enumerate(partials))


def pluck(t, pitch, decay=5):
    if t < 0:
        return 0.0
    return min(1, t / .003) * sum(gain * exp(-decay * (1 + i * .45) * t) * sin(2 * pi * pitch * harmonic * t)
                                 for i, (harmonic, gain) in enumerate(((1, 1), (2, .24), (3, .10), (4, .035))))


def whistle(t, pitch, duration):
    if t < 0 or t >= duration:
        return 0.0
    breath = sin(pi * t / duration) ** .7
    return breath * (sin(2 * pi * pitch * t) + .17 * sin(4 * pi * pitch * t))


def render(name, duration):
    rng = Random(20261127 + sum(map(ord, name)))
    low = broad = 0.0
    for i in range(round(duration * RATE)):
        t = i / RATE
        white = rng.uniform(-1, 1)
        low += .025 * (white - low)
        broad += .24 * (white - broad)
        fibre = broad - low
        if name == 'bridge_pickup':
            value = fibre * sin(pi * t / duration) ** 1.2 * .65 + .12 * resonance(t, 255, 45)
        elif name == 'bridge_rotate':
            value = .22 * fibre * exp(-70 * t) + .34 * resonance(t, 1030, 80, True)
            value += .24 * resonance(t - .018, 680, 90, True) + .15 * resonance(t, 290, 65)
        elif name == 'bridge_place':
            value = .80 * resonance(t, 162, 32) + .23 * resonance(t - .005, 324, 45)
            value += .45 * fibre * exp(-58 * t) + .06 * resonance(t - .012, 1450, 42, True)
        elif name == 'bridge_reject':
            value = .72 * resonance(t, 133, 40) + .16 * fibre * exp(-61 * t)
        elif name == 'bridge_layer':
            value = .37 * resonance(t, 1320, 100, True) + .14 * resonance(t - .012, 920, 115, True)
            value += .16 * fibre * exp(-85 * t)
        elif name == 'bridge_truck_go':
            value = .30 * whistle(t, 523.25, .14) + .28 * whistle(t - .19, 659.25, .18)
            value += .15 * fibre * sin(pi * t / duration) * (.6 + .4 * sin(2 * pi * 33 * t))
            value += sum(.045 * resonance(t - onset, 170, 70) for onset in (.04, .11, .18, .25, .32, .39, .46, .53))
        elif name == 'bridge_skiff_go':
            value = .17 * fibre * sin(pi * t / duration) * (.6 + .4 * sin(2 * pi * 11 * t))
            value += sin(pi * t / duration) ** 1.6 * (.13 * sin(2 * pi * 98 * t) + .035 * sin(2 * pi * 196 * t))
            value += .045 * pluck(t - .07, 392, 11) + .03 * pluck(t - .19, 587.33, 12)
        elif name == 'bridge_trial_fail':
            value = .52 * fibre * sin(pi * t / duration) ** 1.6 * exp(-8 * t)
            value += .15 * resonance(t, 170, 34) + .09 * resonance(t - .03, 255, 45)
        elif name == 'bridge_cross_climax':
            # Immediate full C-major octave chord; decorative harp follows the hit.
            value = sum(gain * pluck(t - onset, pitch, 4.5)
                        for onset, pitch, gain in ((0, 261.63, .43), (.006, 329.63, .35), (.012, 392, .32),
                                                  (0, 523.25, .32), (.006, 659.25, .24), (.012, 783.99, .22)))
            value += .12 * resonance(t, 1046.5, 6, True) + .08 * resonance(t, 523.25, 7, True)
            value += sum(.09 * pluck(t - onset, pitch, 6) for onset, pitch in ((.055, 523.25), (.11, 659.25), (.165, 783.99), (.22, 1046.5)))
            value += .06 * fibre * exp(-9 * t) + .08 * whistle(t, 392, .28)
        elif name == 'bridge_seal_stamp':
            value = .95 * resonance(t, 138, 30) + .33 * resonance(t, 276, 44)
            value += .42 * fibre * exp(-110 * t) + .13 * resonance(t - .005, 480, 68, True)
            value += sum(gain * resonance(t - onset, pitch, 72, True)
                         for onset, pitch, gain in ((.018, 1670, .08), (.040, 2350, .05), (.066, 2910, .03)))
        else:
            raise ValueError(name)
        release = .10 if duration > .5 else .018
        env = max(0, min(1, t / .002, (duration - 1 / RATE - t) / release))
        yield value * env


def write_cue(name, milliseconds, peak, description):
    samples = list(render(name, milliseconds / 1000))
    scale = peak * 32767 / max(abs(value) for value in samples)
    pcm = array('h', (round(value * scale) for value in samples))
    assert pcm[0] == 0 and pcm[-1] == 0
    measured_peak = max(abs(value) for value in pcm) / 32767
    rms = sqrt(sum(value * value for value in pcm) / len(pcm)) / 32767
    if sys.byteorder != 'little':
        pcm.byteswap()
    path = OUTPUT / f'{name}.wav'
    with wave.open(str(path), 'wb') as sound:
        sound.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
        sound.writeframes(pcm.tobytes())
    return {'file': path.name, 'description': description, 'frames': len(samples),
            'durationSeconds': milliseconds / 1000, 'peakDbFS': round(20 * log10(measured_peak), 2),
            'rmsDbFS': round(20 * log10(rms), 2), 'bytes': path.stat().st_size,
            'sha256': sha256(path.read_bytes()).hexdigest()}


if __name__ == '__main__':
    tracks = (
        ('bridge_pickup', 85, .23, '砂岩木件离台轻擦与短促吸脱共鸣'),
        ('bridge_rotate', 105, .31, '厚实黄铜机械棘轮双触点'),
        ('bridge_place', 135, .44, '砂岩落座低音、木石接触与微量黄铜泛音'),
        ('bridge_reject', 115, .27, '低柔木石轻叩'),
        ('bridge_layer', 70, .25, '黄铜导轨卡槽微响'),
        ('bridge_truck_go', 600, .34, '双音短汽笛与轻柔轮轨滚动'),
        ('bridge_skiff_go', 580, .28, '柔和水波、低音浮空引擎与短水珠泛音'),
        ('bridge_trial_fail', 210, .28, '温柔机械泄气刹停'),
        ('bridge_cross_climax', 1200, .49, '八度铜铃大三和弦齐鸣、竖琴与轻蒸汽'),
        ('bridge_seal_stamp', 250, .56, '黄铜印章落纸重音、轻脆金粉微响'),
    )
    manifest = {'source': 'build_bridge_cues.py', 'sourceSha256': sha256(Path(__file__).read_bytes()).hexdigest(),
                'provenance': 'Original deterministic procedural synthesis; no samples, recordings, or external media.',
                'specification': '../b04-motion.md#五声画同步与-sfx-清单',
                'format': '48 kHz mono PCM16', 'sampleRate': RATE, 'channels': 1,
                'assets': [write_cue(*track) for track in tracks]}
    (OUTPUT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'Rendered {len(tracks)} bridge cues; {sum(t[1] for t in tracks)} ms total')
