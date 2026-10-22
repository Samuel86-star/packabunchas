"""Original score + additive synthesis; no downloaded music or sampled instruments.
Rebuild: python3 assets/audio/compose.py (numpy and ffmpeg required).
PCM intermediates live in a temporary directory; only the small MP3 is shipped.
"""
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import wave
import numpy as np

ROOT = Path(__file__).resolve().parent
RATE, BPM, BARS = 32000, 100, 16
BEAT = 60 / BPM
DURATION = BARS * 4 * BEAT
N = round(RATE * DURATION)
mix = np.zeros(N)


def voice(midi, duration, kind):
    t = np.arange(round(duration * RATE)) / RATE
    f = 440 * 2 ** ((midi - 69) / 12)
    phase = 2 * np.pi * f * t
    if kind == 'pad':
        # Breathable, rounded harmonics; slow attack leaves room for puzzle SFX.
        v = np.sin(phase + .08 * np.sin(2*np.pi*.32*t))
        v += .23*np.sin(2*phase+.3) + .07*np.sin(3*phase)
        env = np.minimum(1, t/.18) * np.minimum(1, (duration-t)/.6)
        env *= .92 + .08*np.cos(2*np.pi*.24*t)
    elif kind == 'bass':
        v = np.sin(phase) + .25*np.sin(2*phase)
        env = (1-np.exp(-t*12))*np.exp(-t/.5)*np.minimum(1,(duration-t)/.3)
    elif kind == 'tap':
        v = np.sin(phase) + .4*np.sin(phase*1.49)
        env = (1-np.exp(-t*220))*np.exp(-t/.045)*np.minimum(1,(duration-t)/.02)
    else:
        # Soft glass/wood hybrid, with high overtones decaying before the body.
        v = np.sin(phase)*np.exp(-t/.48)
        v += .26*np.sin(2*phase)*np.exp(-t/.19)
        v += .09*np.sin(3*phase)*np.exp(-t/.09)
        env = (1-np.exp(-t*95))*np.minimum(1,(duration-t)/.25)
    return v * np.maximum(env, 0)


def add(midi, beat, duration, gain, kind='pluck'):
    signal = voice(midi, duration, kind)*gain
    # Wrap release tails into the next cycle, including the final chord's decay.
    index = (round(beat*BEAT*RATE)+np.arange(len(signal))) % N
    np.add.at(mix, index, signal)


# Eight two-bar harmonies, with a suspended last phrase returning gently to D.
chords = [([62,66,69,73,76],38), ([61,64,69,71],45),
          ([59,62,66,69],35), ([59,62,67,69],43),
          ([62,66,69,76],38), ([59,62,66,73],35),
          ([59,62,67,74],43), ([57,62,64,69],45)]
for i, (notes,bass) in enumerate(chords):
    at = i*8
    for j,note in enumerate(notes):
        add(note, at, 4.9, .006/len(notes)**.5, 'pad')
    for offset in (0,3.5,4,7):
        add(bass, at+offset, 1.1, .028, 'bass')
    for j,offset in enumerate((.5,1.75,3,4.5,5.75,7)):
        add(notes[(j*2+i)%len(notes)]+12, at+offset, 1.2, .012 if j%2 else .016)

# A small original question/answer motif, with rests and a varied second phrase.
phrases = [
    [(0,78),(1.5,81),(3,76)], [(1,73),(2.5,76)],
    [(0,78),(2,76),(3,73)], [(1,71)],
    [(.5,74),(2,78)], [(0,76),(2.5,73)],
    [(1,74),(2.5,71)], [(1,69)],
    [(0,78),(1.5,81),(3,83)], [(1,81),(2.5,76)],
    [(.5,78),(2,73)], [(1,74),(3,73)],
    [(0,74),(2,78)], [(1,76),(2.5,74)],
    [(.5,76),(2,73)], [(1,69)],
]
for bar, notes in enumerate(phrases):
    for beat,note in notes:
        add(note, bar*4+beat, 1.4, .033)

# A quiet wood-like backbeat gives movement without a driving drum loop.
for bar in range(BARS):
    for beat in (1, 3):
        add(75 if beat == 1 else 78, bar*4+beat, .2, .008, 'tap')

# Quiet circular echoes (no runtime DSP or render-loop audio work).
dry = mix.copy()
for delay,gain in ((BEAT*.5,.07),(BEAT*1.5,.025)):
    mix += np.roll(dry, round(delay*RATE))*gain
mix -= mix.mean()
mix *= min(.075/np.sqrt(np.mean(mix**2)), .65/np.max(np.abs(mix)))
pcm = (mix*32767).astype('<i2')
target = ROOT/'star-voyage.mp3'
with tempfile.TemporaryDirectory(prefix='xingji-music-') as tmp:
    wav = Path(tmp)/'master.wav'
    with wave.open(str(wav),'wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(RATE);w.writeframes(pcm.tobytes())
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),
                    '-map_metadata','-1','-codec:a','libmp3lame','-b:a','48k',
                    '-write_xing','1',str(target)],check=True)
data=target.read_bytes()
manifest={'title':'星间漫游','file':target.name,'version':2,'bpm':BPM,'bars':BARS,
          'durationSeconds':DURATION,'sampleRate':RATE,'channels':1,'bitrate':48000,
          'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),
          'source':'compose.py — original note sequence and additive synthesis, no third-party samples',
          'pcmPeakDbFS':round(float(20*np.log10(np.max(np.abs(mix)))),2),
          'pcmRmsDbFS':round(float(20*np.log10(np.sqrt(np.mean(mix**2)))),2),
          'pcmLoopBoundaryDelta':round(float(abs(mix[0]-mix[-1])),7)}
(ROOT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(manifest,ensure_ascii=False,indent=2))
