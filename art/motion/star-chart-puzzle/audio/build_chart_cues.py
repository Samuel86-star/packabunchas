"""Legacy cue synthesis plus the shared production chart_page recipe (stdlib + ffmpeg)."""
from array import array
from hashlib import sha256
from math import cos, exp, log10, pi, sin, sqrt
from pathlib import Path
from random import Random
import json
import sys
import subprocess
import wave

RATE = 48000
OUTPUT = Path(__file__).resolve().parent
PAGE_SOURCE = OUTPUT / 'sources/kenney-scratch_001.wav'
PAGE_SOURCE_SHA256 = '8db53f023af3410573861dc7b434a052965b6282573b999af17e31d23557d7d2'
PAGE_DURATION_MS = 160
PAGE_PEAK = 10 ** (-9.8 / 20)
PAGE_DESCRIPTION = '单次厚纸翻页滑擦，30ms平滑起音、单拱形衰减与零尾'


def render_chart_page():
    """Single CC0 paper rub; no delayed scratch or terminal click layer."""
    if sha256(PAGE_SOURCE.read_bytes()).hexdigest() != PAGE_SOURCE_SHA256:
        raise ValueError('chart_page source hash mismatch')
    raw = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-i', str(PAGE_SOURCE), '-af',
        'asetrate=41544.23,aresample=48000,highpass=f=220,lowpass=f=2600,atrim=duration=0.134',
        '-ar', str(RATE), '-ac', '1', '-f', 'f32le', '-',
    ], timeout=30)
    rub = array('f')
    rub.frombytes(raw)
    if sys.byteorder != 'little':
        rub.byteswap()
    frames = round(PAGE_DURATION_MS / 1000 * RATE)
    # Stretch the active rub once, then shape one smooth arch. The final sample
    # is explicitly zero; both envelope slopes reach zero at their boundaries.
    attack = round(.030 * RATE)
    for i in range(frames):
        position = i * (len(rub) - 1) / (frames - 1)
        left = int(position)
        frac = position - left
        value = rub[left] * (1 - frac) + rub[min(left + 1, len(rub) - 1)] * frac
        env = (sin(pi / 2 * i / attack) ** 2 if i < attack else
               cos(pi / 2 * (i - attack) / (frames - 1 - attack)) ** 2)
        yield 0.0 if i in (0, frames - 1) else value * env


def write_chart_page():
    info = write_cue('chart_page', PAGE_DURATION_MS, PAGE_PEAK, PAGE_DESCRIPTION)
    info.update({'sourceSample': 'sources/kenney-scratch_001.wav',
                 'sourceSampleSha256': PAGE_SOURCE_SHA256,
                 'recipe': 'build_chart_cues.py:render_chart_page'})
    return info


def envelope(t, duration, attack=.002, release=.018):
    return max(0, min(1, t / attack, (duration - 1 / RATE - t) / release))


def noise_band(frames, seed, slow=.035, fast=.28):
    rng = Random(seed)
    low = broad = 0.0
    for _ in range(frames):
        white = rng.uniform(-1, 1)
        low += slow * (white - low)
        broad += fast * (white - broad)
        yield broad - low


def strike(t, pitch, decay, metal=False):
    if t < 0:
        return 0.0
    partials = ((1, 1), (2.71, .22), (4.08, .09)) if metal else ((1, 1), (1.59, .25), (2.14, .09))
    return sum(gain * exp(-decay * (1 + index * .6) * t) *
               sin(2 * pi * pitch * ratio * t) for index, (ratio, gain) in enumerate(partials))


def musical_strike(t, pitch, decay, brightness=.24):
    """Harmonic plucked resonance; bright onset without a dissonant bell tail."""
    if t < 0:
        return 0.0
    attack = min(1, t / .003)
    return attack * sum(gain * exp(-decay * (1 + index * .45) * t) *
                        sin(2 * pi * pitch * harmonic * t)
                        for index, (harmonic, gain) in enumerate(
                            ((1, 1), (2, brightness), (3, brightness * .42), (4, .035))))


def render(name, duration):
    if name == 'chart_page':
        yield from render_chart_page()
        return
    frames = round(duration * RATE)
    noise = noise_band(frames, 20261126 + sum(map(ord, name)))
    for i, fibre in enumerate(noise):
        t = i / RATE
        if name == 'chart_select':
            value = .60 * fibre * exp(-62 * t) + .18 * strike(t, 860, 62, True)
        elif name == 'chart_rotate':
            # A short paired mechanical tooth/contact, no sustained electronic pitch.
            value = .35 * fibre * exp(-70 * t) + .33 * strike(t, 1140, 84, True)
            value += .18 * strike(t - .017, 790, 95, True)
        elif name == 'chart_lift':
            value = fibre * sin(pi * t / duration) ** 1.4 * (.8 + .2 * sin(2 * pi * 73 * t))
        elif name == 'chart_snap':
            value = .28 * fibre * exp(-47 * t) + .65 * strike(t, 185, 39)
            value += .16 * strike(t - .009, 310, 52)
        elif name == 'chart_reject':
            value = .10 * fibre * exp(-65 * t) + .72 * strike(t, 142, 46)
        elif name == 'chart_astrolabe_spin':
            # Quiet paired brass teeth accelerate toward the 1.05 s lock/bloom.
            teeth = (0, .095, .180, .255, .320, .380, .430, .475, .510, .540, .565, .585)
            value = sum(.12 * strike(t - onset, 920 + (index % 3) * 65, 105, True) +
                        .055 * strike(t - onset - .009, 670, 125, True)
                        for index, onset in enumerate(teeth))
            value += .10 * fibre * sin(pi * t / duration) ** 1.4
            # Fixed C-major pitches rise naturally; no electronic pitch sweep.
            value += sum((.10 + index * .014) * musical_strike(t - onset, pitch, 6.4, .18)
                         for index, (onset, pitch) in enumerate(
                             ((.015, 261.63), (.100, 329.63), (.185, 392.00),
                              (.270, 523.25), (.355, 659.25), (.440, 783.99), (.520, 1046.50))))
        elif name == 'chart_illuminate':
            # C/E/G in two octaves arrive together, with an immediate clear chord.
            value = sum(gain * musical_strike(t - onset, pitch, 4.8, .28)
                        for onset, pitch, gain in (
                            (0, 261.63, .48), (.009, 329.63, .38), (.018, 392.00, .36),
                            (0, 523.25, .34), (.009, 659.25, .26), (.018, 783.99, .24)))
            # A light harp flourish and sparse high chimes decorate the warm body.
            value += sum(gain * musical_strike(t - onset, pitch, 5.8, .12)
                         for onset, pitch, gain in ((.055, 523.25, .11), (.100, 659.25, .10),
                                                   (.145, 783.99, .09), (.190, 1046.50, .08)))
            value += sum(gain * musical_strike(t - onset, pitch, 6.6, .08)
                         for onset, pitch, gain in ((.025, 1046.50, .065),
                                                   (.065, 1318.51, .045), (.110, 1567.98, .035)))
        elif name == 'chart_stamp_settle':
            # A single deep wax/paper impact, with a dry fibre crack at contact.
            # The low body carries weight; short upper partials remain phone-audible.
            value = .98 * strike(t, 132, 32) + .32 * strike(t, 264, 48)
            value += .52 * fibre * exp(-115 * t)
            value += .16 * strike(t - .006, 380, 76)
            # Sparse gold flecks settle after the hit, never becoming a second thud.
            value += sum(gain * strike(t - onset, pitch, 70, True)
                         for onset, pitch, gain in ((.016, 1580, .085),
                                                   (.037, 2230, .055), (.063, 2860, .030)))
            value += .055 * fibre * exp(-95 * abs(t - .026))
        else:
            raise ValueError(name)
        release = .065 if name == 'chart_astrolabe_spin' else (.12 if duration > .5 else .018)
        yield value * envelope(t, duration, release=release)


def write_cue(name, milliseconds, peak, description):
    samples = list(render(name, milliseconds / 1000))
    scale = peak * 32767 / max(abs(value) for value in samples)
    pcm = array('h', (round(value * scale) for value in samples))
    assert pcm[0] == 0 and pcm[-1] == 0
    rms = sqrt(sum(value * value for value in pcm) / len(pcm)) / 32767
    measured_peak = max(abs(value) for value in pcm) / 32767
    if sys.byteorder != 'little':
        pcm.byteswap()
    file = OUTPUT / f'{name}.wav'
    with wave.open(str(file), 'wb') as sound:
        sound.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
        sound.writeframes(pcm.tobytes())
    return {'file': file.name, 'description': description, 'frames': len(samples),
            'durationSeconds': milliseconds / 1000, 'peakDbFS': round(20 * log10(measured_peak), 2),
            'rmsDbFS': round(20 * log10(rms), 2), 'bytes': file.stat().st_size,
            'sha256': sha256(file.read_bytes()).hexdigest()}


if __name__ == '__main__':
    tracks = (
        ('chart_select', 75, .24, '纸纤维轻触、极轻黄铜微扣'),
        ('chart_rotate', 105, .30, '短促双触点微型黄铜棘轮'),
        ('chart_lift', 85, .22, '厚纸离台的短摩擦气音'),
        ('chart_snap', 135, .40, '厚卡纸贴平、暖木短共鸣'),
        ('chart_reject', 115, .27, '低柔闷木轻叩'),
        ('chart_page', PAGE_DURATION_MS, PAGE_PEAK, PAGE_DESCRIPTION),
        ('chart_astrolabe_spin', 650, .32, '渐密黄铜齿轮轻转、C大调上行竖琴蓄势'),
        ('chart_illuminate', 1100, .48, '八度暖铜片琴C大三和弦、竖琴与轻风铃喜悦绽放'),
        ('chart_stamp_settle', 250, .56, '厚纸火漆干脆低沉落印、轻脆溅射金粉微响'),
    )
    manifest = {'source': 'build_chart_cues.py', 'sourceSha256': sha256(Path(__file__).read_bytes()).hexdigest(),
                'provenance': 'Legacy deterministic procedural cues; chart_page uses Kenney Interface Sounds scratch_001 (CC0), see ../../../audio/LICENSES.md.',
                'specification': '../j04-motion.md#五声画同步与-sfx-清单',
                'format': '48 kHz mono PCM16', 'sampleRate': RATE, 'channels': 1,
                'assets': [write_chart_page() if track[0] == 'chart_page' else write_cue(*track) for track in tracks]}
    (OUTPUT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'Rendered {len(tracks)} chart cues; {sum(item[1] for item in tracks)} ms total')
