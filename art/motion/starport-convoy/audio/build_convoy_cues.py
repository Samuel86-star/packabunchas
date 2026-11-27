"""Render the original SC-M-05 railway cues using only the Python standard library."""
from hashlib import sha256
import json
from math import exp, log10, pi, sin, sqrt, tau
from pathlib import Path
from random import Random
from struct import pack
import wave

ROOT = Path(__file__).resolve().parent
RATE = 48000
WOOD = ((1, 1), (1.71, .28), (2.89, .10))
COPPER = ((1, 1), (2.48, .26), (3.94, .13), (5.58, .046))
STRING = ((1, 1), (2, .34), (3, .13), (4, .06))


class Track:
    def __init__(self, duration, seed):
        self.samples = [0.] * round(duration * RATE)
        self.random = Random(seed)

    def layer(self, start, duration, signal):
        offset = round(start * RATE)
        frames = min(round(duration * RATE), len(self.samples) - offset)
        for i in range(frames):
            # Give every exciter a short release, including layers clipped by the cue end.
            self.samples[offset + i] += signal(i / RATE) * min(1, (frames - i - 1) / 240)

    def strike(self, start, pitch, decay, gain, modes):
        def modal(t):
            return gain * min(1, t / .0013) * sum(
                a * exp(-(1 + j * .43) * t / decay) * sin(tau * f * pitch * t)
                for j, (f, a) in enumerate(modes))
        self.layer(start, 8 * decay, modal)

    def friction(self, start, length, gain, bandwidth, pulse=0):
        low = mid = 0.
        def grain(t):
            nonlocal low, mid
            mid += bandwidth * (self.random.uniform(-1, 1) - mid)
            low += bandwidth * .18 * (mid - low)
            return gain * (mid - low) * sin(pi * t / length) ** 1.4 * (1 + .36 * sin(tau * pulse * t))
        self.layer(start, length, grain)

    def pipe(self, start, length, pitch, gain):
        def wind(t):
            # Pressure settles into pitch and sags gently as the whistle valve closes.
            phase = tau * pitch * (t - .0026 * (1 - exp(-32*t)) - .004 * (t/length)**7)
            phase += .08 * sin(tau * 4.8*t)
            amplitude = min(1, t/.09) * min(1, (length-t)/.24)
            return gain * amplitude * (sin(phase) + .20*sin(2*phase) + .075*sin(3*phase))
        self.layer(start, length, wind)


def lay(t):
    t.strike(0, 358, .013, .84, WOOD)
    t.strike(.017, 1270, .013, .42, COPPER)
    t.friction(.004, .025, .24, .34)


def erase(t):
    t.friction(0, .069, 1.8, .30, 93)
    t.strike(.059, 445, .007, .29, WOOD)


def reject(t):
    t.strike(0, 172, .024, .84, WOOD)
    t.friction(0, .037, .40, .11)


def step(t):
    t.strike(0, 628, .008, .62, WOOD)
    t.strike(.031, 860, .009, .49, COPPER)
    t.friction(.004, .043, .51, .18, 105)


def arrive(t):
    t.strike(0, 1174.66, .048, .70, COPPER)
    t.pipe(.018, .15, 587.33, .22)
    t.pipe(.07, .13, 739.99, .18)


def fail(t):
    t.friction(0, .176, 1.5, .30, 17)
    t.pipe(.011, .11, 156, .095)
    t.strike(.15, 228, .02, .45, WOOD)


def signal(t):
    t.strike(0, 510, .016, .76, WOOD)
    t.strike(.016, 1250, .023, .42, COPPER)
    for i, pitch in enumerate((293.66, 369.99, 440., 587.33, 739.99)):
        t.strike(.055 + i*.048, pitch, .064, .42 - .035*i, STRING)


def couple(t):
    for start, body, ring in ((0, 197, 848), (.225, 164, 730)):
        t.strike(start, body, .031, .85, WOOD)
        t.strike(start+.010, ring, .048, .41, COPPER)
        t.strike(start+.038, ring*1.48, .022, .17, COPPER)
        t.friction(start, .048, .60, .26)


def dispatch(t):
    # D/A whistle above a six-bell D-major chord spanning two registers.
    for i, pitch in enumerate((293.66, 369.99, 440, 587.33, 739.99, 880)):
        t.strike(.0015*i, pitch, .24 + .022*(i%3), .26 - .014*i, COPPER)
    t.friction(0, .96, .69, .23, 13)
    t.pipe(.018, .89, 440, .53)
    t.pipe(.036, .96, 587.33, .36)
    t.friction(.79, .42, .44, .13)


def stamp(t):
    t.strike(0, 128, .035, .96, WOOD)
    t.strike(.004, 352, .021, .46, COPPER)
    t.friction(0, .055, .85, .32)
    for start, pitch in ((.033, 1940), (.068, 2580), (.102, 2230)):
        t.strike(start, pitch, .019, .068, COPPER)


# Encoded peak levels keep repeated gestures quieter than the departure celebration.
CUES = (
    ('lay_rail', lay, .086, -13, '微型木枕落槽与轨扣'),
    ('erase', erase, .096, -15, '木石拔轨摩擦'),
    ('reject', reject, .114, -15, '闷钝木叩'),
    ('tick_step', step, .082, -18, '轮轨双击短拍'),
    ('arrive_one', arrive, .216, -12, '站铃与上行欢呼'),
    ('trial_fail', fail, .233, -13, '蒸汽轻刹与提示木叩'),
    ('signal_green', signal, .55, -9, '转辙器与上行拨弦'),
    ('couple', couple, .45, -9, '两次铜钩连挂'),
    ('dispatch_whistle', dispatch, 1.22, -6, '双管汽笛与跨八度大三和弦铜铃'),
    ('seal_stamp', stamp, .25, -8, '铜章落纸与金粉余响'),
)


def export(name, score, duration, level, description):
    track = Track(duration, 'starport-convoy/' + name)
    score(track)
    scale = 32767 * 10**(level/20) / max(map(abs, track.samples))
    pcm = [round(scale * v) for v in track.samples]
    path = ROOT / ('convoy_' + name + '.wav')
    with wave.open(str(path), 'wb') as out:
        out.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
        out.writeframes(pack(f'<{len(pcm)}h', *pcm))
    rms = sqrt(sum(v*v for v in pcm)/len(pcm))
    return dict(file=path.name, description=description, frames=len(pcm), durationSeconds=duration,
                peakDbFS=round(20*log10(max(map(abs, pcm))/32768), 2),
                rmsDbFS=round(20*log10(rms/32768), 2), bytes=path.stat().st_size,
                sha256=sha256(path.read_bytes()).hexdigest())


if __name__ == '__main__':
    source = Path(__file__)
    manifest = dict(source=source.name, sourceSha256=sha256(source.read_bytes()).hexdigest(),
                    provenance='Original deterministic procedural synthesis; no external recordings or samples.',
                    specification='../c02-motion.md#五声画同步与-sfx-清单', format='48 kHz mono PCM16',
                    sampleRate=RATE, channels=1, assets=[export(*cue) for cue in CUES])
    (ROOT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
