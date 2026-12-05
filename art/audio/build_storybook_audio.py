#!/usr/bin/env python3
"""
Production audio builder for 《星际拼客》 (3 BGM/fanfare MP3s + 35 tailored 48kHz mono WAV SFX).

Zero-cost, 100% commercial-safe provenance (see art/audio/LICENSES.md):
  - Original compositions & physical tactile sound design
  - MuseScore_General.sf3 (MIT License) rendered via FluidSynth
  - Kenney Interface Sounds 1.0 (CC0 1.0 Public Domain) close-mic tactile transients
  - Existing project cloth foley (assets/art/journal-source/home/handmade/working-dock/hero/audio/cloth.wav)

Updates all production audio files and their manifests cleanly so `node godot/tools/sync_assets.mjs`
validates every SHA-256 hash.
"""
from hashlib import sha256
from pathlib import Path
import json
import importlib.util
import math
import shutil
import struct
import subprocess
import sys
import tempfile
import wave
import numpy as np

REPO = Path(__file__).resolve().parents[2]
SF_PATH = Path("/tmp/soundfonts/MuseScore_General.sf3")
KENNEY = Path("/tmp/kenney-cc0/kenney-interface-sounds-master/addons/kenney_interface_sounds")
AUDITION_BGM = Path("/tmp/audio-audition")
RAW_CLOTH = REPO / "assets/art/journal-source/home/handmade/working-dock/hero/audio/cloth.wav"

SR = 48000  # Exact match with all station audio manifests (48 kHz mono PCM16)


def file_sha256(path: Path) -> str:
    return sha256(path.read_bytes()).hexdigest()


def load_mono(path: Path, pitch_semitones: float = 0.0, lp_hz: float = 0.0,
              hp_hz: float = 0.0, max_dur: float = 0.0, trim_silence: bool = True) -> np.ndarray:
    filters = []
    if abs(pitch_semitones) > 1e-3:
        ratio = 2.0 ** (pitch_semitones / 12.0)
        filters.append(f"asetrate={SR * ratio:.2f},aresample={SR}")
    if hp_hz > 0:
        filters.append(f"highpass=f={hp_hz:.1f}")
    if lp_hz > 0:
        filters.append(f"lowpass=f={lp_hz:.1f}")
    if max_dur > 0:
        filters.append(f"atrim=start=0:duration={max_dur:.4f}")
    cmd = ["ffmpeg", "-v", "error", "-i", str(path)]
    if filters:
        cmd += ["-af", ",".join(filters)]
    cmd += ["-ar", str(SR), "-ac", "1", "-f", "f32le", "-"]
    raw = subprocess.check_output(cmd)
    arr = np.frombuffer(raw, dtype=np.float32).copy()
    if trim_silence:
        idx = np.where(np.abs(arr) > 0.004)[0]
        if len(idx) > 0 and idx[0] > 40:
            arr = arr[max(0, idx[0] - 20):]
    return arr


def render_sf_notes(notes, total_dur: float, rev_level: float = 0.28,
                    room_size: float = 0.45, lp_hz: float = 8500.0) -> np.ndarray:
    """notes: list of (ch, prog, pitch, t_sec, dur_sec, vel)"""
    ppq = 480
    tempo_us = 500_000  # 120 BPM (1 beat = 0.5s)
    events = [(0, -1, bytes([0xFF, 0x51, 0x03]) + tempo_us.to_bytes(3, "big"))]
    progs_set = set()
    for ch, prog, pitch, t_sec, dur_sec, vel in notes:
        if (ch, prog) not in progs_set:
            events.append((0, 0, bytes([0xC0 | ch, prog & 0x7F])))
            events.append((0, 1, bytes([0xB0 | ch, 91, 64])))
            progs_set.add((ch, prog))
        t0 = max(0, round(t_sec * 2.0 * ppq))
        t1 = max(t0 + 1, round((t_sec + dur_sec) * 2.0 * ppq))
        events.append((t0, 3, bytes([0x90 | ch, pitch & 0x7F, max(1, min(127, int(vel)))])))
        events.append((t1, 2, bytes([0x80 | ch, pitch & 0x7F, 0])))
    events.sort(key=lambda x: (x[0], x[1]))

    def vlq(n):
        out = [n & 0x7F]
        n >>= 7
        while n:
            out.append((n & 0x7F) | 0x80)
            n >>= 7
        return bytes(reversed(out))

    body = bytearray()
    last = 0
    for t, _, data in events:
        body.extend(vlq(max(0, t - last)))
        body.extend(data)
        last = t
    body.extend(b"\x00\xFF\x2F\x00")
    mid_bytes = b"MThd" + struct.pack(">IHHH", 6, 0, 1, ppq) + b"MTrk" + struct.pack(">I", len(body)) + bytes(body)

    with tempfile.TemporaryDirectory() as td:
        mid = Path(td) / "cue.mid"
        wav = Path(td) / "cue.wav"
        mid.write_bytes(mid_bytes)
        subprocess.run([
            "fluidsynth", "-ni", "-F", str(wav), "-r", str(SR), "-g", "0.90",
            "-o", "synth.reverb.active=1",
            "-o", f"synth.reverb.room-size={room_size}",
            "-o", "synth.reverb.damp=0.45",
            "-o", f"synth.reverb.level={rev_level}",
            "-o", "synth.chorus.active=0",
            str(SF_PATH), str(mid)
        ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        return load_mono(wav, lp_hz=lp_hz, max_dur=total_dur, trim_silence=False)


def pitch_sweep_body(dur: float, f_start: float, f_end: float, decay: float,
                     attack: float = 0.002, harmonic2: float = 0.18) -> np.ndarray:
    n = round(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    k = math.log(max(f_end, 1.0) / max(f_start, 1.0)) / max(dur, 1e-4)
    if abs(k) < 1e-4:
        phase = 2 * math.pi * f_start * t
    else:
        phase = 2 * math.pi * f_start * (np.exp(k * t) - 1.0) / k
    env = (1.0 - np.exp(-t / max(attack, 1e-4))) * np.exp(-t / decay)
    fade_out = np.minimum(1.0, (dur - t) / 0.012)
    sig = (np.sin(phase) + harmonic2 * np.sin(2.0 * phase) * np.exp(-t / (decay * 0.5))) * env * np.maximum(0.0, fade_out)
    return sig.astype(np.float32)


def warm_air_puff(dur: float, seed: int, peak_pos: float = 0.35, hp_hz: float = 400.0, lp_hz: float = 2800.0) -> np.ndarray:
    """Gentle shaped air/steam/paper breath puff via deterministic filtered noise."""
    n = round(dur * SR)
    rng = np.random.default_rng(seed)
    noise = rng.normal(0.0, 0.35, n).astype(np.float32)
    with tempfile.TemporaryDirectory() as td:
        raw_p = Path(td) / "n.wav"
        pcm = np.clip(noise * 32767.0, -32768, 32767).astype(np.int16)
        with wave.open(str(raw_p), "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
        filt = load_mono(raw_p, hp_hz=hp_hz, lp_hz=lp_hz, trim_silence=False)[:n]
    t = np.linspace(0.0, 1.0, len(filt))
    env = np.where(t < peak_pos, np.sin(0.5 * math.pi * t / max(peak_pos, 1e-3)),
                   np.cos(0.5 * math.pi * (t - peak_pos) / max(1.0 - peak_pos, 1e-3))) ** 1.6
    return (filt * env).astype(np.float32)


def mix_and_save_wav(path: Path, layers, total_dur: float, target_peak_db: float = -3.0,
                     fade_out_sec: float = 0.015) -> dict:
    n = round(total_dur * SR)
    buf = np.zeros(n, dtype=np.float64)
    for start_sec, gain, arr in layers:
        i0 = round(start_sec * SR)
        if i0 >= n or len(arr) == 0:
            continue
        i1 = min(n, i0 + len(arr))
        buf[i0:i1] += gain * arr[:i1 - i0]
    buf = np.tanh(buf * 1.12) / 1.12
    fo = min(round(fade_out_sec * SR), n)
    if fo > 1:
        buf[-fo:] *= np.linspace(1.0, 0.0, fo)
    peak = float(np.max(np.abs(buf)))
    if peak > 1e-6:
        buf *= (10.0 ** (target_peak_db / 20.0)) / peak
    pcm = np.clip(buf * 32767.0, -32768, 32767).astype(np.int16)
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    arr_f = pcm.astype(np.float64) / 32768.0
    peak_db = round(20.0 * math.log10(float(np.max(np.abs(arr_f))) + 1e-12), 2)
    rms_db = round(20.0 * math.log10(float(np.sqrt(np.mean(arr_f ** 2))) + 1e-12), 2)
    return {
        "frames": len(pcm),
        "durationSeconds": round(len(pcm) / SR, 4),
        "peakDbFS": peak_db,
        "rmsDbFS": rms_db,
        "bytes": path.stat().st_size,
        "sha256": file_sha256(path),
    }


def measure_mp3(path: Path) -> dict:
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-"])
    arr = np.frombuffer(raw, dtype=np.float32)
    peak_db = round(20.0 * math.log10(float(np.max(np.abs(arr))) + 1e-12), 2)
    rms_db = round(20.0 * math.log10(float(np.sqrt(np.mean(arr ** 2))) + 1e-12), 2)
    b_delta = round(float(np.max(np.abs(arr[:4] - arr[-4:]))), 6) if len(arr) > 8 else 0.0
    probe = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_streams", "-of", "json", str(path)
    ]))["streams"][0]
    return {
        "durationSeconds": round(float(probe["duration"]), 4),
        "sampleRate": int(probe["sample_rate"]),
        "channels": int(probe["channels"]),
        "bitrate": int(probe["bit_rate"]),
        "bytes": path.stat().st_size,
        "sha256": file_sha256(path),
        "pcmPeakDbFS": peak_db,
        "pcmRmsDbFS": rms_db,
        "pcmLoopBoundaryDelta": b_delta,
    }


def install_bgm():
    """Copy approved v2 BGM tracks into art/audio/ and update art/audio/manifest.json."""
    art_audio = REPO / "art/audio"
    mapping = [
        ("star-voyage-v2.mp3", "star-voyage.mp3", "星间漫游", 106, 40, True),
        ("quiet-orbit-v2.mp3", "quiet-orbit.mp3", "纸上星光", 74, 24, True),
        ("level-complete-v2.mp3", "level-complete.mp3", "满载星光", None, None, False),
    ]
    tracks = []
    for src_name, dst_name, title, bpm, bars, loop in mapping:
        src = AUDITION_BGM / src_name
        assert src.exists(), f"Missing approved audition BGM: {src}"
        dst = art_audio / dst_name
        shutil.copy2(src, dst)
        info = measure_mp3(dst)
        tracks.append({"file": dst_name, "title": title, "bpm": bpm, "bars": bars, "loop": loop, **info})
        print(f"BGM {dst_name:20s} {info['durationSeconds']:6.2f}s  {info['bytes']:7,d} B  RMS={info['pcmRmsDbFS']} dB")

    manifest = {
        "version": 9,
        "source": "Original multi-section chamber scores rendered via FluidSynth + MuseScore_General.sf3 (MIT License); see art/audio/LICENSES.md",
        "licenseNotice": "art/audio/LICENSES.md",
        "tracks": tracks,
    }
    (art_audio / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def build_packing_sfx():
    pdir = REPO / "art/audio/packing"
    cloth_src = load_mono(RAW_CLOTH, lp_hz=5200)
    drop1 = load_mono(KENNEY / "drop_001.wav", pitch_semitones=-4.0, lp_hz=3600)
    squish1 = pitch_sweep_body(0.095, 220, 108, decay=0.036, attack=0.005, harmonic2=0.12)
    squish2 = pitch_sweep_body(0.075, 130, 210, decay=0.025, attack=0.006, harmonic2=0.08)
    cloth_info = mix_and_save_wav(pdir / "cloth.wav", [
        (0.000, 0.85, cloth_src),
        (0.000, 0.65, squish1),
        (0.015, 0.58, drop1),
        (0.055, 0.40, squish2),
    ], 0.22, target_peak_db=-3.0)

    # Warm cozy cabin launch (2.75 s): latch lock -> soft steam puff + rising strings -> joyful Harp/Celesta sky bloom!
    latch = load_mono(KENNEY / "switch_004.wav", pitch_semitones=-2.0, lp_hz=5500, max_dur=0.14)
    steam = warm_air_puff(1.25, seed=20261130, peak_pos=0.40, hp_hz=320, lp_hz=2600)
    conf4 = load_mono(KENNEY / "confirmation_004.wav", lp_hz=7600)
    launch_music = render_sf_notes([
        # Rising warm strings & cello cushion
        (0, 49, 50, 0.15, 2.35, 64),
        (0, 49, 57, 0.25, 2.25, 62),
        (0, 49, 62, 0.45, 2.05, 66),
        (0, 49, 66, 0.80, 1.70, 68),
        # Joyful Harp sky breakout arpeggio
        (1, 46, 62, 0.90, 1.60, 86),
        (1, 46, 66, 0.99, 1.55, 90),
        (1, 46, 69, 1.08, 1.50, 94),
        (1, 46, 74, 1.17, 1.45, 100),
        (1, 46, 78, 1.26, 1.40, 104),
        (1, 46, 81, 1.35, 1.35, 100),
        # Celesta & Glockenspiel sparkle at summit
        (2, 8,  86, 1.38, 1.30, 86),
        (3, 9,  81, 1.52, 1.15, 72),
    ], total_dur=2.75, rev_level=0.45, room_size=0.62)
    takeoff_info = mix_and_save_wav(pdir / "takeoff.wav", [
        (0.000, 0.55, latch),
        (0.050, 0.35, pitch_sweep_body(0.14, 140, 260, decay=0.06)),
        (0.140, 0.40, steam),
        (0.100, 0.96, launch_music),
        (1.180, 0.32, conf4),
    ], 2.75, target_peak_db=-2.5, fade_out_sec=0.18)

    sources = {
        "cloth": {
            "file": "cloth.wav",
            "sourceRecord": "art/audio/build_storybook_audio.py + assets/art/journal-source/home/handmade/working-dock/hero/audio/cloth.wav + Kenney Interface Sounds (CC0)",
            "sha256": cloth_info["sha256"],
            "rights": "Project original + CC0; see art/audio/LICENSES.md",
        },
        "takeoff": {
            "file": "takeoff.wav",
            "recipe": "art/audio/build_storybook_audio.py",
            "sha256": takeoff_info["sha256"],
            "rights": "Project original + MuseScore_General (MIT) + Kenney Interface Sounds (CC0); see art/audio/LICENSES.md",
        },
    }
    (pdir / "sources.json").write_text(json.dumps(sources, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Packing SFX: cloth={cloth_info['bytes']:,} B, takeoff={takeoff_info['bytes']:,} B")


def build_chart_page():
    # Use the same source recipe as the legacy chart-only builder.
    recipe = REPO / "art/motion/star-chart-puzzle/audio/build_chart_cues.py"
    spec = importlib.util.spec_from_file_location("chart_cues", recipe)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.write_chart_page()


def build_chart_page_only():
    cdir = REPO / "art/motion/star-chart-puzzle/audio"
    mpath = cdir / "manifest.json"
    manifest = json.loads(mpath.read_text(encoding="utf-8"))
    page = next(asset for asset in manifest["assets"] if asset["file"] == "chart_page.wav")
    page.update(build_chart_page())
    manifest["sourceSha256"] = file_sha256(cdir / manifest["source"])
    mpath.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Chart page: {page['durationSeconds']} s, peak={page['peakDbFS']} dBFS, RMS={page['rmsDbFS']} dBFS")


def build_chart_sfx():
    cdir = REPO / "art/motion/star-chart-puzzle/audio"
    mpath = cdir / "manifest.json"
    manifest = json.loads(mpath.read_text(encoding="utf-8"))

    # Preload shared Kenney CC0 transients
    open1 = load_mono(KENNEY / "open_001.wav", pitch_semitones=+3.5, lp_hz=7200)
    click3 = load_mono(KENNEY / "click_003.wav", pitch_semitones=+2.0)
    click4 = load_mono(KENNEY / "click_004.wav", pitch_semitones=-2.0, lp_hz=6000)
    drop2 = load_mono(KENNEY / "drop_002.wav", pitch_semitones=+1.5, lp_hz=6800)
    pluck1 = load_mono(KENNEY / "pluck_001.wav", pitch_semitones=+2.0, lp_hz=6500)
    tick1 = load_mono(KENNEY / "tick_001.wav", pitch_semitones=-1.0, lp_hz=6800)
    tick2 = load_mono(KENNEY / "tick_002.wav", pitch_semitones=+2.5, lp_hz=7400)
    sw2 = load_mono(KENNEY / "switch_002.wav", pitch_semitones=+3.0, lp_hz=6200, max_dur=0.09)
    gl2 = load_mono(KENNEY / "glass_002.wav", pitch_semitones=+2.0, lp_hz=7000)
    scr3 = load_mono(KENNEY / "scratch_003.wav", pitch_semitones=-1.0, hp_hz=900, lp_hz=5200)
    err7 = load_mono(KENNEY / "error_007.wav", pitch_semitones=-3.0, lp_hz=2600)
    close2 = load_mono(KENNEY / "close_002.wav", pitch_semitones=-6.0, lp_hz=2800)
    conf4 = load_mono(KENNEY / "confirmation_004.wav", lp_hz=7600)
    gl1 = load_mono(KENNEY / "glass_001.wav", pitch_semitones=+2.0, lp_hz=8000)

    specs = {}
    # 1. chart_select (Scheme 2 — Soft Parchment & Wood: velvety thick-paper touch + soft muted wood drop)
    d1_soft = load_mono(KENNEY / "drop_001.wav", pitch_semitones=-3.5, lp_hz=2600, max_dur=0.11)
    s3_soft = load_mono(KENNEY / "scratch_003.wav", pitch_semitones=-2.0, hp_hz=900, lp_hz=3800, max_dur=0.07)
    specs["chart_select.wav"] = mix_and_save_wav(cdir / "chart_select.wav", [
        (0.000, 0.90, d1_soft),
        (0.000, 0.32, s3_soft),
    ], 0.12, target_peak_db=-8.5, fade_out_sec=0.025)

    # 2. chart_rotate
    specs["chart_rotate.wav"] = mix_and_save_wav(cdir / "chart_rotate.wav", [
        (0.000, 0.72, tick1),
        (0.036, 0.95, tick2),
        (0.034, 0.58, sw2),
        (0.038, 0.20, gl2),
    ], 0.18, target_peak_db=-3.5)

    # 3. chart_lift
    specs["chart_lift.wav"] = mix_and_save_wav(cdir / "chart_lift.wav", [
        (0.000, 0.75, scr3),
        (0.000, 0.45, pitch_sweep_body(0.065, 280, 520, decay=0.022, attack=0.006, harmonic2=0.10)),
        (0.010, 0.40, open1),
    ], 0.15, target_peak_db=-4.5)

    # 4. chart_snap
    specs["chart_snap.wav"] = mix_and_save_wav(cdir / "chart_snap.wav", [
        (0.000, 0.90, drop2),
        (0.000, 0.55, click4),
        (0.000, 0.55, pitch_sweep_body(0.085, 290, 115, decay=0.026, harmonic2=0.25)),
        (0.014, 0.52, pluck1),
    ], 0.23, target_peak_db=-2.5)

    # 5. chart_reject
    specs["chart_reject.wav"] = mix_and_save_wav(cdir / "chart_reject.wav", [
        (0.000, 0.72, pitch_sweep_body(0.085, 240, 165, decay=0.032, attack=0.003, harmonic2=0.20)),
        (0.000, 0.38, err7),
        (0.070, 0.85, pitch_sweep_body(0.105, 185, 118, decay=0.040, attack=0.003, harmonic2=0.16)),
    ], 0.23, target_peak_db=-4.0)

    # 6. chart_page: single smooth 160 ms rub shared with the chart-only recipe.
    specs["chart_page.wav"] = build_chart_page()

    # 7. chart_astrolabe_spin (0.65 s): accelerating brass ticks + rising harp anticipation!
    spin_harp = render_sf_notes([
        (0, 46, 60, 0.02, 0.45, 72),
        (0, 46, 64, 0.11, 0.45, 76),
        (0, 46, 67, 0.20, 0.45, 82),
        (0, 46, 72, 0.29, 0.40, 88),
        (0, 46, 76, 0.38, 0.35, 92),
        (1, 8,  79, 0.47, 0.25, 84),
    ], total_dur=0.65, rev_level=0.35)
    specs["chart_astrolabe_spin.wav"] = mix_and_save_wav(cdir / "chart_astrolabe_spin.wav", [
        (0.000, 0.45, load_mono(KENNEY / "tick_002.wav", pitch_semitones=+0.0)),
        (0.105, 0.50, load_mono(KENNEY / "tick_002.wav", pitch_semitones=+2.0)),
        (0.195, 0.55, load_mono(KENNEY / "tick_002.wav", pitch_semitones=+4.0)),
        (0.275, 0.60, load_mono(KENNEY / "tick_002.wav", pitch_semitones=+5.5)),
        (0.345, 0.65, load_mono(KENNEY / "tick_002.wav", pitch_semitones=+7.0)),
        (0.410, 0.65, load_mono(KENNEY / "tick_002.wav", pitch_semitones=+8.5)),
        (0.470, 0.55, gl2),
        (0.000, 0.90, spin_harp),
    ], 0.65, target_peak_db=-3.5, fade_out_sec=0.04)

    # 8. chart_illuminate (1.15 s): golden constellation Harp + Celesta + Glockenspiel bloom!
    bloom = render_sf_notes([
        (0, 46, 60, 0.00, 1.05, 88),
        (0, 46, 64, 0.05, 1.05, 92),
        (0, 46, 67, 0.10, 1.05, 96),
        (0, 46, 72, 0.15, 1.00, 102),
        (0, 46, 76, 0.21, 0.95, 104),
        (1, 8,  79, 0.18, 0.98, 86),
        (2, 9,  84, 0.24, 0.92, 80),
    ], total_dur=1.15, rev_level=0.45)
    specs["chart_illuminate.wav"] = mix_and_save_wav(cdir / "chart_illuminate.wav", [
        (0.000, 0.42, conf4),
        (0.040, 0.30, gl1),
        (0.000, 0.96, bloom),
    ], 1.15, target_peak_db=-2.2, fade_out_sec=0.08)

    # 9. chart_stamp_settle (0.45 s): heavy wax-seal thump + golden sparkle glint!
    stamp_glint = render_sf_notes([
        (0, 46, 72, 0.00, 0.35, 82),
        (1, 8,  79, 0.04, 0.35, 78),
        (2, 9,  84, 0.08, 0.32, 68),
    ], total_dur=0.38, rev_level=0.30)
    specs["chart_stamp_settle.wav"] = mix_and_save_wav(cdir / "chart_stamp_settle.wav", [
        (0.000, 0.95, pitch_sweep_body(0.130, 145, 58, decay=0.048, attack=0.002, harmonic2=0.28)),
        (0.000, 0.78, close2),
        (0.008, 0.35, load_mono(KENNEY / "scratch_002.wav", pitch_semitones=-4.0, lp_hz=3200, max_dur=0.09)),
        (0.065, 0.75, stamp_glint),
    ], 0.45, target_peak_db=-2.0, fade_out_sec=0.04)

    manifest["provenance"] = "art/audio/build_storybook_audio.py — MuseScore_General.sf3 (MIT) + Kenney Interface Sounds (CC0); see art/audio/LICENSES.md"
    manifest["sourceSha256"] = file_sha256(cdir / manifest["source"])
    for a in manifest["assets"]:
        a.update(specs[a["file"]])
    mpath.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Chart SFX: updated {len(specs)} cues")


def build_bridge_sfx():
    bdir = REPO / "art/motion/bridge-workshop/audio"
    mpath = bdir / "manifest.json"
    manifest = json.loads(mpath.read_text(encoding="utf-8"))

    open1 = load_mono(KENNEY / "open_001.wav", pitch_semitones=+1.0, lp_hz=6200)
    click4 = load_mono(KENNEY / "click_004.wav", pitch_semitones=-3.5, lp_hz=5400)
    drop3 = load_mono(KENNEY / "drop_003.wav", pitch_semitones=-1.5, lp_hz=6000)
    pluck2 = load_mono(KENNEY / "pluck_002.wav", pitch_semitones=-1.0, lp_hz=5800)
    tick1 = load_mono(KENNEY / "tick_001.wav", pitch_semitones=-3.0, lp_hz=6000)
    tick2 = load_mono(KENNEY / "tick_002.wav", pitch_semitones=+0.5, lp_hz=6600)
    sw3 = load_mono(KENNEY / "switch_003.wav", pitch_semitones=+1.0, lp_hz=5800, max_dur=0.10)
    tog1 = load_mono(KENNEY / "toggle_001.wav", pitch_semitones=+2.0, lp_hz=6800, max_dur=0.11)
    gl2 = load_mono(KENNEY / "glass_002.wav", pitch_semitones=+3.0, lp_hz=7200)
    err7 = load_mono(KENNEY / "error_007.wav", pitch_semitones=-4.0, lp_hz=2400)
    close2 = load_mono(KENNEY / "close_002.wav", pitch_semitones=-6.5, lp_hz=2600)
    conf2 = load_mono(KENNEY / "confirmation_002.wav", lp_hz=7600)

    specs = {}
    # 1. bridge_pickup
    specs["bridge_pickup.wav"] = mix_and_save_wav(bdir / "bridge_pickup.wav", [
        (0.000, 0.72, open1),
        (0.000, 0.52, pitch_sweep_body(0.065, 250, 480, decay=0.022, harmonic2=0.16)),
    ], 0.15, target_peak_db=-4.0)

    # 2. bridge_rotate
    specs["bridge_rotate.wav"] = mix_and_save_wav(bdir / "bridge_rotate.wav", [
        (0.000, 0.76, tick1),
        (0.038, 0.92, tick2),
        (0.036, 0.62, sw3),
    ], 0.19, target_peak_db=-3.5)

    # 3. bridge_place (heftier warm wood-stone seating click!)
    specs["bridge_place.wav"] = mix_and_save_wav(bdir / "bridge_place.wav", [
        (0.000, 0.88, drop3),
        (0.000, 0.62, click4),
        (0.000, 0.70, pitch_sweep_body(0.095, 235, 92, decay=0.030, harmonic2=0.28)),
        (0.016, 0.44, pluck2),
    ], 0.24, target_peak_db=-2.5)

    # 4. bridge_reject
    specs["bridge_reject.wav"] = mix_and_save_wav(bdir / "bridge_reject.wav", [
        (0.000, 0.75, pitch_sweep_body(0.085, 215, 148, decay=0.032, harmonic2=0.20)),
        (0.000, 0.36, err7),
        (0.072, 0.85, pitch_sweep_body(0.110, 165, 105, decay=0.042, harmonic2=0.16)),
    ], 0.24, target_peak_db=-4.0)

    # 5. bridge_layer (crisp brass rail height toggle)
    specs["bridge_layer.wav"] = mix_and_save_wav(bdir / "bridge_layer.wav", [
        (0.000, 0.82, tog1),
        (0.012, 0.35, gl2),
        (0.000, 0.42, pitch_sweep_body(0.045, 420, 690, decay=0.015)),
    ], 0.14, target_peak_db=-3.8)

    # 6. bridge_truck_go (0.60 s): warm joyful cozy 2-note brass/woodwind horn + rolling wheels!
    horn = render_sf_notes([
        (0, 60, 62, 0.00, 0.18, 86),  # French Horn D4
        (0, 60, 67, 0.17, 0.30, 94),  # French Horn G4
        (1, 12, 62, 0.00, 0.14, 72),  # Marimba punch
        (1, 12, 67, 0.17, 0.22, 78),
    ], total_dur=0.60, rev_level=0.30)
    specs["bridge_truck_go.wav"] = mix_and_save_wav(bdir / "bridge_truck_go.wav", [
        (0.000, 0.90, horn),
        (0.100, 0.35, load_mono(KENNEY / "tick_001.wav", pitch_semitones=-4.0)),
        (0.240, 0.35, load_mono(KENNEY / "tick_001.wav", pitch_semitones=-3.0)),
        (0.380, 0.30, load_mono(KENNEY / "tick_001.wav", pitch_semitones=-2.0)),
    ], 0.60, target_peak_db=-3.0, fade_out_sec=0.05)

    # 7. bridge_skiff_go (0.58 s): breezy harp ripple + buoyant celesta glide!
    skiff = render_sf_notes([
        (0, 46, 62, 0.00, 0.48, 82),
        (0, 46, 66, 0.07, 0.45, 86),
        (0, 46, 69, 0.14, 0.42, 90),
        (0, 46, 74, 0.22, 0.36, 94),
        (1, 8,  81, 0.24, 0.34, 74),
    ], total_dur=0.58, rev_level=0.38)
    specs["bridge_skiff_go.wav"] = mix_and_save_wav(bdir / "bridge_skiff_go.wav", [
        (0.000, 0.35, warm_air_puff(0.45, seed=20261202, peak_pos=0.30, hp_hz=600, lp_hz=3600)),
        (0.000, 0.92, skiff),
    ], 0.58, target_peak_db=-3.2, fade_out_sec=0.05)

    # 8. bridge_trial_fail (0.32 s): gentle cushiony steam brake + soft wooden stop!
    specs["bridge_trial_fail.wav"] = mix_and_save_wav(bdir / "bridge_trial_fail.wav", [
        (0.000, 0.55, warm_air_puff(0.28, seed=20261203, peak_pos=0.22, hp_hz=500, lp_hz=2600)),
        (0.015, 0.72, pitch_sweep_body(0.11, 210, 145, decay=0.04)),
        (0.110, 0.80, pitch_sweep_body(0.14, 160, 98, decay=0.05)),
    ], 0.32, target_peak_db=-3.5, fade_out_sec=0.03)

    # 9. bridge_cross_climax (1.20 s): triumphant brass-bell + harp + celesta crossing fanfare!
    climax = render_sf_notes([
        (0, 46, 62, 0.00, 1.10, 88),
        (0, 46, 66, 0.06, 1.10, 92),
        (0, 46, 69, 0.12, 1.05, 96),
        (0, 46, 74, 0.18, 1.00, 102),
        (0, 46, 78, 0.25, 0.95, 104),
        (1, 8,  81, 0.22, 0.96, 88),
        (2, 9,  86, 0.28, 0.92, 82),
        (3, 12, 62, 0.00, 0.60, 78),
    ], total_dur=1.20, rev_level=0.45)
    specs["bridge_cross_climax.wav"] = mix_and_save_wav(bdir / "bridge_cross_climax.wav", [
        (0.000, 0.42, conf2),
        (0.000, 0.96, climax),
        (0.050, 0.25, warm_air_puff(0.45, seed=20261204, peak_pos=0.25, hp_hz=700, lp_hz=3200)),
    ], 1.20, target_peak_db=-2.2, fade_out_sec=0.08)

    # 10. bridge_seal_stamp (0.45 s)
    stamp_glint = render_sf_notes([
        (0, 46, 69, 0.00, 0.35, 84),
        (1, 8,  74, 0.04, 0.35, 80),
        (2, 9,  81, 0.08, 0.32, 70),
    ], total_dur=0.38, rev_level=0.30)
    specs["bridge_seal_stamp.wav"] = mix_and_save_wav(bdir / "bridge_seal_stamp.wav", [
        (0.000, 0.95, pitch_sweep_body(0.135, 140, 56, decay=0.050, harmonic2=0.28)),
        (0.000, 0.80, close2),
        (0.065, 0.78, stamp_glint),
    ], 0.45, target_peak_db=-2.0, fade_out_sec=0.04)

    manifest["provenance"] = "art/audio/build_storybook_audio.py — MuseScore_General.sf3 (MIT) + Kenney Interface Sounds (CC0); see art/audio/LICENSES.md"
    manifest["sourceSha256"] = file_sha256(bdir / manifest["source"])
    for a in manifest["assets"]:
        a.update(specs[a["file"]])
    mpath.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Bridge SFX: updated {len(specs)} cues")


def build_convoy_level_start():
    """Short D5/A5 welcome, softer than the existing arrival/celebration cues."""
    expected_font = "5b85b6c2c61d10b2b91cddd41efcce7b25cd31c8271d511c73afafbef20b6fa3"
    if file_sha256(SF_PATH) != expected_font:
        raise ValueError("Level-start cue requires the licensed MuseScore_General v0.2 source")
    notes = render_sf_notes([
        (0, 12, 74, 0.000, 0.12, 66),  # Marimba: warm wooden body, D5 then A5.
        (0, 12, 81, 0.095, 0.12, 68),
        (1, 11, 74, 0.000, 0.10, 34),  # Quiet vibraphone adds a rounded brass ring.
        (1, 11, 81, 0.095, 0.11, 36),
    ], total_dur=0.28, rev_level=0.14, room_size=0.28, lp_hz=5200)
    info = mix_and_save_wav(REPO / "art/motion/starport-convoy/audio/convoy_level_start.wav",
                             [(0.0, 0.9, notes)], 0.28, target_peak_db=-6.0, fade_out_sec=0.055)
    return {"file": "convoy_level_start.wav", "description": "暖木琴与轻铜铃上行双音开场", **info,
            "sampleSource": {"path": str(SF_PATH), "sha256": expected_font,
                             "license": "MIT; art/audio/LICENSES.md"}}


def save_convoy_manifest(manifest, specs):
    vdir = REPO / "art/motion/starport-convoy/audio"
    by_name = {asset["file"]: asset for asset in manifest["assets"]}
    for name, info in specs.items():
        if name not in by_name:
            asset = {"file": name}
            manifest["assets"].append(asset)
            by_name[name] = asset
        by_name[name].update(info)
    manifest["sourceSha256"] = file_sha256(vdir / manifest["source"])
    manifest["buildSources"] = [{"file": "art/audio/build_storybook_audio.py", "sha256": file_sha256(Path(__file__))}]
    (vdir / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def build_convoy_level_start_only():
    manifest = json.loads((REPO / "art/motion/starport-convoy/audio/manifest.json").read_text(encoding="utf-8"))
    info = build_convoy_level_start()
    save_convoy_manifest(manifest, {info["file"]: info})
    print(f"Convoy level start: {info['durationSeconds']} s, peak={info['peakDbFS']} dBFS, RMS={info['rmsDbFS']} dBFS")


def build_convoy_sfx():
    vdir = REPO / "art/motion/starport-convoy/audio"
    mpath = vdir / "manifest.json"
    manifest = json.loads(mpath.read_text(encoding="utf-8"))

    tog2 = load_mono(KENNEY / "toggle_002.wav", pitch_semitones=+3.0, lp_hz=6800, max_dur=0.08)
    click5 = load_mono(KENNEY / "click_005.wav", pitch_semitones=+1.0)
    min2 = load_mono(KENNEY / "minimize_002.wav", pitch_semitones=+2.0, lp_hz=5600, max_dur=0.12)
    err7 = load_mono(KENNEY / "error_007.wav", pitch_semitones=-3.5, lp_hz=2500)
    tick1 = load_mono(KENNEY / "tick_001.wav", pitch_semitones=-2.0, lp_hz=5200)
    tick2 = load_mono(KENNEY / "tick_002.wav", pitch_semitones=+1.0, lp_hz=5800)
    sw3 = load_mono(KENNEY / "switch_003.wav", pitch_semitones=+1.5, lp_hz=6400, max_dur=0.14)
    drop4 = load_mono(KENNEY / "drop_004.wav", pitch_semitones=+1.0, lp_hz=6600, max_dur=0.16)
    conf2 = load_mono(KENNEY / "confirmation_002.wav", pitch_semitones=+1.0, lp_hz=7800)
    gl1 = load_mono(KENNEY / "glass_001.wav", pitch_semitones=+2.0, lp_hz=8000)
    close2 = load_mono(KENNEY / "close_002.wav", pitch_semitones=-6.0, lp_hz=2800)

    specs = {}
    # 1. convoy_lay_rail (110 ms): ultra-crisp domino/abacus sleeper click!
    specs["convoy_lay_rail.wav"] = mix_and_save_wav(vdir / "convoy_lay_rail.wav", [
        (0.000, 0.85, tog2),
        (0.000, 0.65, click5),
        (0.000, 0.42, pitch_sweep_body(0.040, 520, 310, decay=0.012, harmonic2=0.22)),
    ], 0.11, target_peak_db=-3.5)

    # 2. convoy_erase (140 ms): soft reverse wooden pluck-off
    specs["convoy_erase.wav"] = mix_and_save_wav(vdir / "convoy_erase.wav", [
        (0.000, 0.72, min2),
        (0.000, 0.48, pitch_sweep_body(0.055, 390, 210, decay=0.018, harmonic2=0.14)),
    ], 0.14, target_peak_db=-4.5)

    # 3. convoy_reject
    specs["convoy_reject.wav"] = mix_and_save_wav(vdir / "convoy_reject.wav", [
        (0.000, 0.72, pitch_sweep_body(0.080, 230, 158, decay=0.030, harmonic2=0.18)),
        (0.000, 0.35, err7),
        (0.068, 0.85, pitch_sweep_body(0.105, 178, 112, decay=0.038, harmonic2=0.15)),
    ], 0.23, target_peak_db=-4.2)

    # 4. convoy_tick_step (85 ms): ultra-clean gentle rhythmic rail double-tap (low fatigue!)
    specs["convoy_tick_step.wav"] = mix_and_save_wav(vdir / "convoy_tick_step.wav", [
        (0.000, 0.68, tick1),
        (0.034, 0.50, tick2),
        (0.000, 0.30, pitch_sweep_body(0.030, 320, 190, decay=0.010)),
    ], 0.085, target_peak_db=-6.0)

    # 5. convoy_arrive_one (0.42 s): sparkling station bell + ascending fifth!
    arr_notes = render_sf_notes([
        (0, 12, 69, 0.00, 0.24, 82),
        (0, 12, 74, 0.08, 0.32, 88),
        (1, 8,  81, 0.09, 0.32, 82),
        (2, 9,  86, 0.13, 0.28, 70),
    ], total_dur=0.42, rev_level=0.32)
    specs["convoy_arrive_one.wav"] = mix_and_save_wav(vdir / "convoy_arrive_one.wav", [
        (0.000, 0.38, conf2),
        (0.055, 0.28, gl1),
        (0.000, 0.92, arr_notes),
    ], 0.42, target_peak_db=-3.0, fade_out_sec=0.04)

    # 6. convoy_trial_fail (0.34 s): soft steam brake + gentle stop bonk
    specs["convoy_trial_fail.wav"] = mix_and_save_wav(vdir / "convoy_trial_fail.wav", [
        (0.000, 0.58, warm_air_puff(0.29, seed=20261205, peak_pos=0.20, hp_hz=550, lp_hz=2800)),
        (0.020, 0.68, pitch_sweep_body(0.10, 220, 150, decay=0.038)),
        (0.115, 0.80, pitch_sweep_body(0.14, 165, 102, decay=0.048)),
    ], 0.34, target_peak_db=-3.5, fade_out_sec=0.03)

    # 7. convoy_signal_green (0.56 s): crisp switch lever + uplifting harp green-light pluck!
    green_notes = render_sf_notes([
        (0, 46, 62, 0.05, 0.45, 86),
        (0, 46, 69, 0.12, 0.42, 92),
        (0, 46, 74, 0.19, 0.36, 96),
        (1, 8,  81, 0.21, 0.34, 78),
    ], total_dur=0.56, rev_level=0.35)
    specs["convoy_signal_green.wav"] = mix_and_save_wav(vdir / "convoy_signal_green.wav", [
        (0.000, 0.78, sw3),
        (0.000, 0.92, green_notes),
    ], 0.56, target_peak_db=-2.8, fade_out_sec=0.04)

    # 8. convoy_couple (0.46 s): twin satisfying brass coupler clanks + warm metallic ring!
    ring = render_sf_notes([
        (0, 11, 74, 0.02, 0.36, 76),  # Vibraphone warm brass resonance
        (0, 11, 81, 0.15, 0.30, 82),
    ], total_dur=0.46, rev_level=0.30)
    specs["convoy_couple.wav"] = mix_and_save_wav(vdir / "convoy_couple.wav", [
        (0.000, 0.82, drop4),
        (0.000, 0.55, pitch_sweep_body(0.070, 260, 110, decay=0.024)),
        (0.135, 0.90, load_mono(KENNEY / "drop_002.wav", pitch_semitones=+2.0, lp_hz=6800)),
        (0.135, 0.55, pitch_sweep_body(0.075, 310, 130, decay=0.026)),
        (0.000, 0.72, ring),
    ], 0.46, target_peak_db=-2.8, fade_out_sec=0.04)

    # 9. convoy_dispatch_whistle (1.22 s): cozy nostalgic harbor train fifth whistle + festive chime!
    whistle = render_sf_notes([
        # Warm soft Flute + French Horn cozy fifth chord (nostalgic, never piercing!)
        (0, 73, 74, 0.00, 0.45, 72),  # Flute D5
        (0, 73, 81, 0.00, 0.45, 68),  # Flute A5
        (1, 60, 62, 0.02, 0.46, 74),  # Warm Horn D4
        (1, 60, 69, 0.02, 0.46, 70),  # Warm Horn A4
        # Joyful Harp + Celesta + Glockenspiel departure cascade
        (2, 46, 62, 0.32, 0.85, 88),
        (2, 46, 66, 0.39, 0.80, 92),
        (2, 46, 69, 0.46, 0.75, 96),
        (2, 46, 74, 0.53, 0.68, 102),
        (3, 8,  81, 0.56, 0.65, 88),
        (4, 9,  86, 0.62, 0.58, 82),
    ], total_dur=1.22, rev_level=0.44)
    specs["convoy_dispatch_whistle.wav"] = mix_and_save_wav(vdir / "convoy_dispatch_whistle.wav", [
        (0.000, 0.34, warm_air_puff(0.50, seed=20261206, peak_pos=0.25, hp_hz=600, lp_hz=3200)),
        (0.000, 0.95, whistle),
        (0.450, 0.32, conf2),
    ], 1.22, target_peak_db=-2.2, fade_out_sec=0.08)

    # 10. convoy_seal_stamp (0.45 s)
    stamp_glint = render_sf_notes([
        (0, 46, 74, 0.00, 0.35, 84),
        (1, 8,  81, 0.04, 0.35, 80),
        (2, 9,  86, 0.08, 0.32, 70),
    ], total_dur=0.38, rev_level=0.30)
    specs["convoy_seal_stamp.wav"] = mix_and_save_wav(vdir / "convoy_seal_stamp.wav", [
        (0.000, 0.95, pitch_sweep_body(0.135, 145, 58, decay=0.048, harmonic2=0.28)),
        (0.000, 0.78, close2),
        (0.065, 0.78, stamp_glint),
    ], 0.45, target_peak_db=-2.0, fade_out_sec=0.04)

    manifest["provenance"] = "art/audio/build_storybook_audio.py — MuseScore_General.sf3 (MIT) + Kenney Interface Sounds (CC0); see art/audio/LICENSES.md"
    specs["convoy_level_start.wav"] = build_convoy_level_start()
    save_convoy_manifest(manifest, specs)
    print(f"Convoy SFX: updated {len(specs)} cues")


def build_signal_sfx():
    sdir = REPO / "art/motion/star-letter-weaving/audio"
    mpath = sdir / "manifest.json"
    manifest = json.loads(mpath.read_text(encoding="utf-8"))

    scr1 = load_mono(KENNEY / "scratch_001.wav", pitch_semitones=-2.5, hp_hz=700, lp_hz=4800)
    scr3 = load_mono(KENNEY / "scratch_003.wav", pitch_semitones=-1.0, hp_hz=900, lp_hz=5200)
    scr4 = load_mono(KENNEY / "scratch_004.wav", pitch_semitones=-2.0, hp_hz=650, lp_hz=4600)
    tuck = load_mono(KENNEY / "click_002.wav", pitch_semitones=-4.0, lp_hz=3500)
    close2 = load_mono(KENNEY / "close_002.wav", pitch_semitones=-5.5, lp_hz=3000)
    gl1 = load_mono(KENNEY / "glass_001.wav", pitch_semitones=+2.5, lp_hz=8200)
    conf2 = load_mono(KENNEY / "confirmation_002.wav", pitch_semitones=+1.5, lp_hz=7800)

    specs = {}
    # 1. paper_foley (0.49 s): rich multi-step letter unfolding & crisp corner crease!
    specs["paper_foley.wav"] = mix_and_save_wav(sdir / "paper_foley.wav", [
        (0.000, 0.72, scr1),
        (0.110, 0.85, scr4),
        (0.280, 0.65, scr3),
        (0.390, 0.50, tuck),
    ], 0.49, target_peak_db=-3.5, fade_out_sec=0.04)

    # 2. gather_breath (0.14 s): soft airy star-breeze inhale with subtle harp breath
    breath_note = render_sf_notes([(0, 46, 74, 0.02, 0.11, 56)], total_dur=0.14, rev_level=0.35)
    specs["gather_breath.wav"] = mix_and_save_wav(sdir / "gather_breath.wav", [
        (0.000, 0.75, warm_air_puff(0.13, seed=20261207, peak_pos=0.65, hp_hz=650, lp_hz=3800)),
        (0.000, 0.42, breath_note),
    ], 0.14, target_peak_db=-5.5, fade_out_sec=0.02)

    # 3. seam_chime (0.58 s): crisp rising 5-note pentatonic Celesta + Harp + glass sparkle!
    seam = render_sf_notes([
        (0, 46, 62, 0.00, 0.50, 82),
        (0, 46, 66, 0.06, 0.48, 86),
        (0, 46, 69, 0.12, 0.44, 90),
        (1, 8,  74, 0.18, 0.38, 86),
        (2, 9,  81, 0.24, 0.34, 80),
    ], total_dur=0.58, rev_level=0.38)
    specs["seam_chime.wav"] = mix_and_save_wav(sdir / "seam_chime.wav", [
        (0.000, 0.35, conf2),
        (0.140, 0.30, gl1),
        (0.000, 0.94, seam),
    ], 0.58, target_peak_db=-2.5, fade_out_sec=0.05)

    # 4. seal_resonance (0.88 s): wax-seal press thump -> lush resonant major-9th bell & harp decay!
    res = render_sf_notes([
        (0, 46, 50, 0.05, 0.80, 86),
        (0, 46, 62, 0.07, 0.80, 92),
        (0, 46, 66, 0.11, 0.76, 94),
        (0, 46, 69, 0.15, 0.72, 96),
        (1, 8,  74, 0.16, 0.70, 88),
        (2, 9,  81, 0.20, 0.66, 78),
    ], total_dur=0.88, rev_level=0.48)
    specs["seal_resonance.wav"] = mix_and_save_wav(sdir / "seal_resonance.wav", [
        (0.000, 0.88, pitch_sweep_body(0.130, 140, 56, decay=0.048, harmonic2=0.26)),
        (0.000, 0.70, close2),
        (0.030, 0.94, res),
    ], 0.88, target_peak_db=-2.2, fade_out_sec=0.07)

    manifest["provenance"] = "art/audio/build_storybook_audio.py — MuseScore_General.sf3 (MIT) + Kenney Interface Sounds (CC0); see art/audio/LICENSES.md"
    for a in manifest["assets"]:
        info = specs[a["file"]]
        a["durationSeconds"] = info["durationSeconds"]
        a["sha256"] = info["sha256"]
        a["bytes"] = info["bytes"]
    mpath.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Signal SFX: updated {len(specs)} cues")


def main():
    if sys.argv[1:] == ["--chart-page-only"]:
        build_chart_page_only()
        return
    if sys.argv[1:]:
        raise SystemExit("Usage: build_storybook_audio.py [--chart-page-only]")
    assert SF_PATH.exists(), f"Missing SoundFont: {SF_PATH}"
    assert KENNEY.exists(), f"Missing Kenney CC0 folder: {KENNEY}"
    install_bgm()
    build_packing_sfx()
    build_chart_sfx()
    build_bridge_sfx()
    build_convoy_sfx()
    build_signal_sfx()
    print("ALL 38 PRODUCTION AUDIO FILES & MANIFESTS UPDATED!")


if __name__ == "__main__":
    main()
