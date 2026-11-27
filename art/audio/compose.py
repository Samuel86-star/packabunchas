"""Original cheerful score and damped acoustic models; no third-party samples.
Rebuild with Python/numpy + ffmpeg. PCM intermediates are temporary.
"""
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import wave
import numpy as np

ROOT = Path(__file__).resolve().parent
RATE, BPM, BARS = 32000, 102, 8
BEAT = 60 / BPM
DURATION = BARS * 4 * BEAT
N = round(RATE * DURATION)


def note_velocity(beat, midi):
    """Repeatable performance variation, with a clear but gentle metric accent."""
    on_beat = abs(beat-round(beat)) < .08
    position = round(beat) % 4
    accent = (1.08 if position == 0 else .96 if position == 2 else .86) if on_beat else .72
    variation = ((midi*17 + round(beat*1000)*13) % 11 - 5) * .005
    return float(np.clip(accent + variation, .65, 1.12))


def voice(midi, duration, guitar=False, velocity=1.0):
    t = np.arange(round(duration * RATE)) / RATE
    f = 440 * 2 ** ((midi - 69) / 12)
    # A rounded fundamental with richer low harmonics and a quiet music-box
    # shimmer. Higher partials decay faster so the sustain stays warm.
    out = np.zeros(len(t))
    for harmonic, gain in ((1, 1), (2, .48), (3, .26), (4, .16),
                           (5, .085), (6, .05), (7, .028), (8, .016)):
        detune = (1 + .00012 * harmonic * (harmonic-1)) if not guitar else 1
        if f * harmonic * detune >= RATE * .45:
            continue  # Keep any future high notes below the aliasing region.
        decay = (.30 if guitar else .62) * (.72+.28*velocity) / harmonic**.55
        brightness = velocity**(.35*min(harmonic-1, 4))
        out += gain * brightness * np.sin(2*np.pi*f*harmonic*detune*t) * np.exp(-t/decay)
    attack = (.003 if guitar else .005) / (.75+.25*velocity)
    env = (1-np.exp(-t/attack)) * np.minimum(1, (duration-t)/.08)
    return out * np.maximum(env, 0) * velocity


def micro_pulse(index):
    """A distant, short gear/tine tick; no square wave or pitched beep tail."""
    t = np.arange(round(.18*RATE))/RATE
    noise = np.random.default_rng(20261029+index).normal(0, .25, len(t))
    frequencies = np.fft.rfftfreq(len(t), 1/RATE)
    band = (1-np.exp(-(frequencies/850)**4)) / (1+(frequencies/3200)**6)
    grain = np.fft.irfft(np.fft.rfft(noise)*band, n=len(t))
    tine = sum(gain*np.sin(2*np.pi*f*t)*np.exp(-t/decay)
               for f, gain, decay in ((1175, .22, .030), (1741, .09, .019), (2390, .035, .012)))
    envelope = (1-np.exp(-t/.008))*np.minimum(1, (.18-t)/.015)
    return (tine + grain*.25*np.exp(-t/.035))*envelope


def midrange_eq(frequencies):
    # A gentle, broad scoop around 300–800 Hz; preserve bass body and the
    # quiet upper shimmer. Apply AFTER loudness normalization, never make up
    # this cut with a broadband gain boost that would refill the SFX window.
    octaves = np.log2(np.maximum(frequencies, 1)/490)
    cut_db = -4 * np.exp(-.5*(octaves/.80)**4)
    return 10**(cut_db/20)


def pulse_beats():
    # Half-beat placements, slightly staggered rather than nudged downbeats.
    return [beat+.5+(.035, -.018, .060, .012)[i % 4]
            for i, beat in enumerate(range(0, BARS*4, 2))]


def score_notes(quiet):
    """Separate arrangements, not the same score played at different gains.

    Events are (MIDI note, beat, duration, gain, marimba). Keeping the shared
    tempo and major tonal family makes scene crossfades gentle; different
    melodies, rests and accompaniment patterns give each scene its own role.
    """
    events = []
    chords = [[62,66,69,74], [67,71,74,79], [62,66,69,74], [69,73,76,81]]
    for bar in range(BARS):
        notes = chords[(bar//2) % 4]
        at = bar*4
        if quiet:
            # Four light, separated marimba contacts. No long chord pad;
            # upper chord tones stay present even while the melody rests.
            pattern = (1, 2, 3, 2) if bar % 2 == 0 else (2, 1, 2, 3)
            for offset, tone in zip((0, 1.25, 2, 3.25), pattern):
                events.append((notes[tone], at+offset, .78, .036, True))
            bass = ((0, notes[0]-12), (2, notes[2]-12))
        else:
            # Bouncing eighth notes and a small off-beat upper-register reply.
            for j, tone in enumerate((0, 2, 1, 3, 2, 1, 3, 2)):
                events.append((notes[tone], at+j*.5+(.035 if j % 2 else 0),
                               .64, .030, True))
            if bar % 2:
                for offset, tone in ((2.75, 1), (3.5, 2)):
                    events.append((notes[tone]+12, at+offset, .48, .020, False))
            bass = ((0, notes[0]-12), (1.5, notes[2]-12), (2.75, notes[0]-12))
        for offset, note in bass:
            events.append((note, at+offset, .45, .022 if quiet else .028, True))
    if quiet:
        # Mostly stepwise phrases with real gaps: attentive, airy, still bright.
        melody = [(0,78),(1,76),(2.5,74),(5,76),
                  (8,79),(9,78),(10.5,76),(13,78),
                  (16,78),(17,81),(18.5,78),(21,76),
                  (24,76),(25,78),(26.5,76),(29,73),(31,74)]
    else:
        # A distinct call-and-response hook: leaps, repeated answers and pickups.
        melody = [(0,78),(.75,81),(1.5,86),(2.5,81),(3,78),(3.5,81),
                  (4.5,86),(5,81),(6,78),(7.5,74),
                  (8,79),(8.75,83),(9.5,86),(10.5,83),(11,79),(11.5,83),
                  (12.5,86),(13,83),(14,81),(15.5,79),
                  (16,78),(16.75,81),(17.5,86),(18.5,81),(19,78),(19.5,81),
                  (20.5,86),(21,88),(22,86),(23.5,81),
                  (24,81),(24.75,85),(25.5,88),(26.5,85),(27,81),(27.5,76),
                  (28.5,81),(29,78),(30,76),(31.5,73)]
    events.extend((note, beat, .95 if quiet else .78, .032 if quiet else .048, False)
                  for beat, note in melody)
    return events


def compose(quiet):
    mix = np.zeros(N)
    for note, beat, duration, gain, marimba in score_notes(quiet):
        signal = voice(note, duration, marimba, note_velocity(beat, note))*gain
        index = (round(beat*BEAT*RATE)+np.arange(len(signal))) % N
        np.add.at(mix, index, signal)
    # Every two beats on the off-beat, with small offsets and alternating weight.
    # A full pattern repeats with the loop; no random drift or growing density.
    for i, beat in enumerate(pulse_beats()):
        pulse = micro_pulse(i) * (.016 if quiet else .032) * (1 if i % 2 == 0 else .78)
        index = (round(beat*BEAT*RATE)+np.arange(len(pulse))) % N
        np.add.at(mix, index, pulse)
    # Short, unfiltered early reflections retain clear upper harmonics.
    # Circular taps make a seamless loop without a dark feedback/low-pass tail.
    frequencies = np.fft.rfftfreq(N, 1/RATE)
    dry = mix.copy()
    for delay, gain in ((.071, .065), (.113, .045), (.181, .025)):
        mix += np.roll(dry, round(delay*RATE))*gain
    mix -= mix.mean()
    mix *= min((.070 if quiet else .078)/np.sqrt(np.mean(mix**2)), .42/np.max(np.abs(mix)))
    mix = np.fft.irfft(np.fft.rfft(mix)*midrange_eq(frequencies), n=N)
    return mix



def victory():
    """Three-second D-major reward: rising chimes, tonic resolution, airy dust."""
    mix = np.zeros(RATE*3)
    notes = [(0,74),(.18,78),(.36,81),(.54,86),(.82,85),(1.02,86)]
    notes += [(1.32,n) for n in (74,78,81,86)]
    for at, note in notes:
        signal = voice(note, min(1.65, 3-at), velocity=1.08)*.10
        start = round(at*RATE)
        mix[start:start+len(signal)] += signal[:len(mix)-start]
    t = np.arange(len(mix))/RATE
    noise = np.random.default_rng(102).normal(0, 1, len(mix))
    hz = np.fft.rfftfreq(len(mix), 1/RATE)
    dust = np.fft.irfft(np.fft.rfft(noise)*np.exp(-((hz-3400)/1900)**2), n=len(mix))
    mix += dust*.018*np.sin(np.pi*np.clip(t/1.4,0,1))**2
    mix *= np.minimum(1, (3-t)/.35)
    mix *= min(.14/np.sqrt(np.mean(mix**2)), .65/np.max(np.abs(mix)))
    return mix


def export_tracks():
    tracks=[]
    scores = [('star-voyage.mp3','星间漫游',compose(False),True),
              ('quiet-orbit.mp3','纸上星光',compose(True),True),
              ('level-complete.mp3','满载星光',victory(),False)]
    for file, title, mix, loop in scores:
        pcm=(mix*32767).astype('<i2')
        with tempfile.TemporaryDirectory(prefix='xingji-music-') as tmp:
            wav=Path(tmp)/'master.wav'
            with wave.open(str(wav),'wb') as w:
                w.setnchannels(1);w.setsampwidth(2);w.setframerate(RATE);w.writeframes(pcm.tobytes())
            subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),'-map_metadata','-1','-codec:a','libmp3lame','-b:a','64k','-write_xing','1',str(ROOT/file)],check=True)
        data=(ROOT/file).read_bytes()
        tracks.append(dict(file=file,title=title,bpm=BPM if loop else None,bars=BARS if loop else None,loop=loop,durationSeconds=len(mix)/RATE,sampleRate=RATE,channels=1,bitrate=64000,bytes=len(data),sha256=hashlib.sha256(data).hexdigest(),pcmPeakDbFS=round(float(20*np.log10(np.max(np.abs(mix)))),2),pcmRmsDbFS=round(float(20*np.log10(np.sqrt(np.mean(mix**2)))),2),pcmLoopBoundaryDelta=round(float(abs(mix[0]-mix[-1])),7)))
    manifest=dict(version=8,source='compose.py — original 102 BPM major-key scores: playful leaping music-box home theme and sparse stepwise marimba puzzle theme, unfiltered early reflections, gentle mid scoop and three-second victory chimes; no third-party samples',tracks=tracks)
    (ROOT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(manifest,ensure_ascii=False,indent=2))


if __name__ == "__main__":
    export_tracks()
