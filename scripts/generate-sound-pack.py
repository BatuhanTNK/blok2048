#!/usr/bin/env python3
"""
Blok 2048 — Original Warm Wood, Marimba & Crystal Sound Pack Generator.

Synthesizes all 9 tactile gameplay effects (mono 16-bit PCM WAV) and
all 8 musical celebration & pet cheer motifs (44.1 kHz OGG Vorbis)
using physical modal synthesis, soft mallet transients, kalimba/crystal
overtones, expressive woodwind pet chirps, and warm acoustic room air.

100% original procedural acoustic audio created for Blok 2048.
"""

from __future__ import annotations

import math
import os
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np
from scipy import signal

ROOT = Path(__file__).resolve().parent.parent
SFX_DIR = ROOT / "assets" / "sfx"
VOICE_DIR = ROOT / "assets" / "voice"

RNG = np.random.default_rng(204808)

# F Major / Pentatonic reference pitches (Hz)
NOTES = {
    "C3": 130.81, "D3": 146.83, "F3": 174.61, "G3": 196.00, "A3": 220.00, "Bb3": 233.08,
    "C4": 261.63, "D4": 293.66, "E4": 329.63, "F4": 349.23, "G4": 392.00, "A4": 440.00, "Bb4": 466.16,
    "C5": 523.25, "D5": 587.33, "E5": 659.25, "F5": 698.46, "G5": 783.99, "A5": 880.00, "Bb5": 932.33,
    "C6": 1046.50, "D6": 1174.66, "E6": 1318.51, "F6": 1396.91, "G6": 1567.98, "A6": 1760.00,
    "C7": 2093.00,
}


def bandpass(x: np.ndarray, sr: int, low: float, high: float, order: int = 2) -> np.ndarray:
    nyq = sr * 0.5
    lo = max(20.0, min(low, nyq * 0.92)) / nyq
    hi = max(lo + 0.01, min(high, nyq * 0.96)) / nyq
    sos = signal.butter(order, [lo, hi], btype="bandpass", output="sos")
    return signal.sosfilt(sos, x)


def lowpass(x: np.ndarray, sr: int, cutoff: float, order: int = 2) -> np.ndarray:
    nyq = sr * 0.5
    wn = max(40.0, min(cutoff, nyq * 0.96)) / nyq
    sos = signal.butter(order, wn, btype="lowpass", output="sos")
    return signal.sosfilt(sos, x)


def highpass(x: np.ndarray, sr: int, cutoff: float, order: int = 2) -> np.ndarray:
    nyq = sr * 0.5
    wn = max(15.0, min(cutoff, nyq * 0.92)) / nyq
    sos = signal.butter(order, wn, btype="highpass", output="sos")
    return signal.sosfilt(sos, x)


def add_at(buf: np.ndarray, sig: np.ndarray, sr: int, start_s: float, gain: float = 1.0) -> None:
    idx = int(round(start_s * sr))
    if idx >= len(buf) or idx + len(sig) <= 0:
        return
    src_start = max(0, -idx)
    dst_start = max(0, idx)
    count = min(len(sig) - src_start, len(buf) - dst_start)
    if count > 0:
        buf[dst_start : dst_start + count] += sig[src_start : src_start + count] * gain


def add_stereo(buf: np.ndarray, sig: np.ndarray, sr: int, start_s: float, gain: float = 1.0, pan: float = 0.0) -> None:
    """Equal-power pan (-1 left .. +1 right) into a (2, N) stereo buffer."""
    angle = (max(-1.0, min(1.0, pan)) + 1.0) * 0.25 * math.pi
    add_at(buf[0], sig, sr, start_s, gain * math.cos(angle))
    add_at(buf[1], sig, sr, start_s, gain * math.sin(angle))


def wood_tap(
    sr: int,
    pitch: float = 420.0,
    dur: float = 0.11,
    cavity: float = 185.0,
    hardness: float = 0.65,
    pitch_drop: float = 0.08,
) -> np.ndarray:
    """Physically-modeled rosewood/walnut block tap with cavity body and mallet transient."""
    n = int(round(dur * sr))
    t = np.arange(n, dtype=np.float64) / sr
    out = np.zeros(n, dtype=np.float64)

    # Hardwood block modal ratios (closely coupled organic wood modes)
    modes = [
        (1.00, 1.00, 0.022),
        (1.47, 0.62 * hardness, 0.014),
        (2.14, 0.44 * hardness, 0.0095),
        (3.08, 0.26 * hardness, 0.0065),
        (4.35, 0.14 * hardness, 0.0042),
    ]
    for ratio, amp, tau in modes:
        f0 = pitch * ratio
        if f0 > sr * 0.45:
            continue
        # Tiny downward transient chirp as wood settles
        phase = 2.0 * math.pi * f0 * (t + (pitch_drop * 0.012) * (1.0 - np.exp(-t / 0.012)))
        env = (1.0 - np.exp(-t / 0.0012)) * np.exp(-t / tau)
        out += amp * env * np.sin(phase)

    # Warm board cavity thump beneath the block
    if cavity > 40.0:
        cav_phase = 2.0 * math.pi * cavity * (t + 0.004 * (1.0 - np.exp(-t / 0.018)))
        cav_env = (1.0 - np.exp(-t / 0.0022)) * np.exp(-t / 0.036)
        out += 0.62 * cav_env * np.sin(cav_phase)

    # Crisp organic wooden contact transient
    noise = RNG.standard_normal(n)
    knock = bandpass(noise, sr, pitch * 1.6, min(sr * 0.44, pitch * 6.5), order=2)
    knock_env = (1.0 - np.exp(-t / 0.0005)) * np.exp(-t / (0.0032 + 0.002 * (1.0 - hardness)))
    out += (0.52 * hardness) * knock_env * knock
    return out


def marimba_note(
    sr: int,
    freq: float,
    dur: float = 0.34,
    brightness: float = 0.65,
    warmth: float = 0.85,
) -> np.ndarray:
    """Warm rosewood marimba bar with resonant tube sustain and soft yarn mallet strike."""
    n = int(round(dur * sr))
    t = np.arange(n, dtype=np.float64) / sr
    out = np.zeros(n, dtype=np.float64)

    # Longer fundamental decay for lower notes, crisp for high notes
    scale = max(0.55, min(1.5, 520.0 / max(150.0, freq)))
    tau1 = min(dur * 0.55, 0.14 * scale * warmth + 0.06)

    # Tuned marimba bar modes: fundamental + double-octave (3.99x) + high wood mode (9.55x)
    modes = [
        (1.000, 1.00, tau1, 0.0030),
        (1.002, 0.18, tau1 * 0.92, 0.0045),  # warm double-resonance micro-chorus
        (2.000, 0.09 * warmth, tau1 * 0.42, 0.0025),
        (3.992, 0.34 * brightness, min(0.085, tau1 * 0.28), 0.0012),
        (9.550, 0.08 * brightness, 0.015, 0.0008),
    ]
    for ratio, amp, tau, atk in modes:
        f = freq * ratio
        if f > sr * 0.46:
            continue
        # Subtle initial mallet pitch flex (+0.6% over first 8ms)
        phase = 2.0 * math.pi * f * (t + 0.006 * 0.008 * (1.0 - np.exp(-t / 0.008)))
        env = (1.0 - np.exp(-t / atk)) * np.exp(-t / max(0.005, tau))
        out += amp * env * np.sin(phase)

    # Soft rubber/yarn mallet impact on rosewood
    mallet_noise = bandpass(RNG.standard_normal(n), sr, max(450.0, freq * 1.4), min(sr * 0.43, freq * 4.8 + 1400.0), order=2)
    mallet_env = (1.0 - np.exp(-t / 0.0007)) * np.exp(-t / 0.0055)
    out += (0.28 * brightness) * mallet_env * mallet_noise
    return out


def crystal_bell(
    sr: int,
    freq: float,
    dur: float = 0.42,
    shimmer: float = 0.55,
) -> np.ndarray:
    """Delicate crystal celesta / glass chime with warm silky shimmer and zero harshness."""
    n = int(round(dur * sr))
    t = np.arange(n, dtype=np.float64) / sr
    out = np.zeros(n, dtype=np.float64)

    scale = max(0.45, min(1.3, 880.0 / max(300.0, freq)))
    tau = min(dur * 0.52, 0.16 * scale + 0.07)

    # Paired crystalline partials for gentle 5-7 Hz shimmering beat
    partials = [
        (1.0000, 0.85, tau, 0.0022),
        (1.0038, 0.34 * shimmer, tau * 0.94, 0.0030),
        (2.0015, 0.36, tau * 0.54, 0.0016),
        (2.7560, 0.15 * shimmer, tau * 0.32, 0.0012),
        (4.0040, 0.09 * shimmer, tau * 0.20, 0.0010),
    ]
    for ratio, amp, decay, atk in partials:
        f = freq * ratio
        if f > sr * 0.46:
            continue
        env = (1.0 - np.exp(-t / atk)) * np.exp(-t / max(0.008, decay))
        out += amp * env * np.sin(2.0 * math.pi * f * t)

    # Tiny crystalline ping transient
    ping = bandpass(RNG.standard_normal(n), sr, min(sr * 0.38, freq * 2.5), min(sr * 0.46, freq * 5.0 + 1200.0), order=2)
    out += 0.10 * shimmer * (1.0 - np.exp(-t / 0.0005)) * np.exp(-t / 0.0045) * ping
    return lowpass(out, sr, min(sr * 0.45, 9200.0), order=2)


def kalimba_note(sr: int, freq: float, dur: float = 0.36) -> np.ndarray:
    """Cozy acoustic thumb-piano kalimba pluck with hollow wooden body warmth."""
    n = int(round(dur * sr))
    t = np.arange(n, dtype=np.float64) / sr
    out = np.zeros(n, dtype=np.float64)

    tau = min(dur * 0.52, 0.20)
    # Tine pitch-pull transient on pluck
    phase1 = 2.0 * math.pi * freq * (t + 0.014 * 0.009 * (1.0 - np.exp(-t / 0.009)))
    out += 1.00 * (1.0 - np.exp(-t / 0.0016)) * np.exp(-t / tau) * np.sin(phase1)
    if freq * 2.0 < sr * 0.45:
        out += 0.22 * (1.0 - np.exp(-t / 0.0012)) * np.exp(-t / (tau * 0.45)) * np.sin(2.0 * phase1)
    if freq * 2.93 < sr * 0.45:
        out += 0.28 * (1.0 - np.exp(-t / 0.0008)) * np.exp(-t / 0.024) * np.sin(2.0 * math.pi * freq * 2.93 * t)
    if freq * 5.42 < sr * 0.45:
        out += 0.11 * (1.0 - np.exp(-t / 0.0006)) * np.exp(-t / 0.012) * np.sin(2.0 * math.pi * freq * 5.42 * t)

    # Thumb nail & hollow wood box resonance
    box = np.sin(2.0 * math.pi * 275.0 * t) * np.exp(-t / 0.022) * (1.0 - np.exp(-t / 0.002))
    pluck = bandpass(RNG.standard_normal(n), sr, 1200.0, min(sr * 0.44, 4800.0), order=2)
    out += 0.22 * box + 0.16 * np.exp(-t / 0.004) * pluck
    return out


def pet_chirp(
    sr: int,
    f_start: float,
    f_peak: float,
    f_end: float,
    dur: float = 0.14,
    breath: float = 0.06,
) -> np.ndarray:
    """Adorable warm wooden-ocarina / forest-companion happy chirp."""
    n = int(round(dur * sr))
    t = np.arange(n, dtype=np.float64) / sr
    u = t / max(1e-6, dur)

    # Smooth musical pitch arc (start -> peak -> settle)
    freq_curve = np.where(
        u < 0.52,
        f_start + (f_peak - f_start) * np.sin(0.5 * math.pi * (u / 0.52)),
        f_peak + (f_end - f_peak) * (0.5 - 0.5 * np.cos(math.pi * (u - 0.52) / 0.48)),
    )
    # Soft expressive vibrato on tail
    freq_curve = freq_curve * (1.0 + 0.007 * np.sin(2.0 * math.pi * 14.0 * t) * np.clip((u - 0.30) / 0.70, 0.0, 1.0))
    phase = 2.0 * math.pi * np.cumsum(freq_curve) / sr

    env = np.sin(math.pi * np.clip(u, 0.0, 1.0)) ** 0.90
    env *= 1.0 - np.exp(-t / 0.011)
    # Warm round wooden ocarina timbre (gentle 2nd harmonic, velvety top)
    tone = 0.88 * np.sin(phase) + 0.14 * np.sin(2.0 * phase)

    air = bandpass(RNG.standard_normal(n), sr, max(420.0, f_start * 0.7), min(sr * 0.40, f_peak * 1.6), order=2)
    return lowpass(env * (tone + breath * air), sr, min(sr * 0.44, 3400.0), order=2)


def apply_room_reverb_mono(sig: np.ndarray, sr: int, wet: float = 0.12, rt60: float = 0.28) -> np.ndarray:
    if wet <= 0.0:
        return sig
    ir_len = int(round(rt60 * sr))
    ir = np.zeros(ir_len, dtype=np.float64)
    # Warm small wood-room early reflections (ms, gain)
    for ms, g in [(7.5, 0.42), (13.2, -0.31), (19.8, 0.25), (27.4, -0.19), (36.1, 0.14)]:
        idx = int(round(ms * 0.001 * sr))
        if idx < ir_len:
            ir[idx] += g
    t = np.arange(ir_len, dtype=np.float64) / sr
    diff = RNG.standard_normal(ir_len) * np.exp(-6.9 * t / max(0.05, rt60))
    diff[: int(0.010 * sr)] = 0.0
    diff = lowpass(diff, sr, 4200.0, order=2)
    ir += 0.28 * diff
    ir /= max(1e-6, np.sqrt(np.sum(ir * ir)))
    rev = signal.fftconvolve(sig, ir, mode="full")[: len(sig)]
    return (1.0 - wet) * sig + wet * rev


def apply_room_reverb_stereo(sig: np.ndarray, sr: int, wet: float = 0.18, rt60: float = 0.42) -> np.ndarray:
    out = np.zeros_like(sig)
    for ch, shift in [(0, 1.0), (1, 1.13)]:
        ir_len = int(round(rt60 * sr))
        ir = np.zeros(ir_len, dtype=np.float64)
        for ms, g in [(8.0 * shift, 0.40), (14.5 * shift, -0.29), (22.3 * shift, 0.23), (31.8 * shift, -0.17), (43.0 * shift, 0.12)]:
            idx = int(round(ms * 0.001 * sr))
            if idx < ir_len:
                ir[idx] += g
        t = np.arange(ir_len, dtype=np.float64) / sr
        diff = RNG.standard_normal(ir_len) * np.exp(-6.9 * t / max(0.08, rt60))
        diff[: int(0.011 * sr)] = 0.0
        diff = lowpass(diff, sr, 4800.0, order=2)
        ir += 0.30 * diff
        ir /= max(1e-6, np.sqrt(np.sum(ir * ir)))
        rev = signal.fftconvolve(sig[ch], ir, mode="full")[: sig.shape[1]]
        out[ch] = (1.0 - wet) * sig[ch] + wet * rev
    return out


def master_audio(sig: np.ndarray, sr: int, target_peak: float, fade_in_ms: float = 1.5, fade_out_ms: float = 18.0) -> np.ndarray:
    """DC block, gentle warm headroom limiter, peak normalize, and exact zero-crossing edge fades."""
    is_stereo = sig.ndim == 2
    channels = [sig[0], sig[1]] if is_stereo else [sig]
    cleaned = []
    for ch in channels:
        x = highpass(ch.astype(np.float64), sr, 28.0, order=2)
        x -= np.mean(x)
        cleaned.append(x)
    arr = np.vstack(cleaned) if is_stereo else cleaned[0]

    # Soft analog warmth saturation only on loud peaks
    peak0 = float(np.max(np.abs(arr)))
    if peak0 > 1e-8:
        arr = np.tanh(arr / peak0 * 1.15) / math.tanh(1.15)
        peak1 = float(np.max(np.abs(arr)))
        arr = arr * (target_peak / max(1e-8, peak1))

    n = arr.shape[-1]
    fi = max(4, min(n // 4, int(round(fade_in_ms * 0.001 * sr))))
    fo = max(12, min(n // 2, int(round(fade_out_ms * 0.001 * sr))))
    win_in = 0.5 * (1.0 - np.cos(math.pi * np.arange(fi) / fi))
    win_out = 0.5 * (1.0 + np.cos(math.pi * np.arange(fo) / (fo - 1)))

    if is_stereo:
        arr[:, :fi] *= win_in
        arr[:, -fo:] *= win_out
        arr[:, 0] = 0.0
        arr[:, -1] = 0.0
    else:
        arr[:fi] *= win_in
        arr[-fo:] *= win_out
        arr[0] = 0.0
        arr[-1] = 0.0
    return arr


def write_wav_mono(path: Path, sig: np.ndarray, sr: int) -> dict:
    clipped = np.clip(sig, -0.999, 0.999)
    pcm = np.round(clipped * 32767.0).astype("<i2")
    pcm[0] = 0
    pcm[-1] = 0
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())
    norm = pcm.astype(np.float64) / 32768.0
    return {
        "name": path.name,
        "sr": sr,
        "dur": len(pcm) / sr,
        "peak": float(np.max(np.abs(norm))),
        "first": float(norm[0]),
        "last": float(norm[-1]),
        "bytes": path.stat().st_size,
    }


def write_ogg_stereo(path: Path, sig: np.ndarray, sr: int, quality: float = 4.5) -> dict:
    clipped = np.clip(sig, -0.999, 0.999)
    interleaved = np.empty(clipped.shape[1] * 2, dtype="<i2")
    interleaved[0::2] = np.round(clipped[0] * 32767.0).astype("<i2")
    interleaved[1::2] = np.round(clipped[1] * 32767.0).astype("<i2")
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        tmp_path = Path(tmp.name)
    try:
        with wave.open(str(tmp_path), "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(sr)
            wf.writeframes(interleaved.tobytes())
        subprocess.run(
            [
                "ffmpeg", "-y", "-v", "error",
                "-i", str(tmp_path),
                "-c:a", "libvorbis", "-q:a", str(quality),
                str(path),
            ],
            check=True,
        )
    finally:
        tmp_path.unlink(missing_ok=True)
    return {
        "name": path.name,
        "sr": sr,
        "dur": sig.shape[1] / sr,
        "peak": float(np.max(np.abs(clipped))),
        "bytes": path.stat().st_size,
    }


# =============================================================================
# CHANNEL 1: 9 TACTILE GAMEPLAY EFFECTS (Warm Wood, Marimba & Crystal)
# =============================================================================

def build_effects() -> list[dict]:
    reports = []

    # 1. pickup (44.1 kHz, 0.082s): Light maple wooden tile lift tap
    sr = 44100
    buf = np.zeros(int(round(0.082 * sr)))
    add_at(buf, wood_tap(sr, pitch=680.0, dur=0.068, cavity=290.0, hardness=0.58, pitch_drop=-0.06), sr, 0.0, 1.0)
    add_at(buf, kalimba_note(sr, NOTES["C6"], dur=0.065), sr, 0.002, 0.24)
    buf = apply_room_reverb_mono(buf, sr, wet=0.06, rt60=0.14)
    buf = master_audio(buf, sr, target_peak=0.58, fade_in_ms=1.2, fade_out_ms=14.0)
    reports.append(write_wav_mono(SFX_DIR / "pickup.wav", buf, sr))

    # 2. place (44.1 kHz, 0.130s): Crisp, deeply satisfying walnut board drop "TOK!"
    sr = 44100
    buf = np.zeros(int(round(0.130 * sr)))
    add_at(buf, wood_tap(sr, pitch=395.0, dur=0.115, cavity=172.0, hardness=0.84, pitch_drop=0.12), sr, 0.0, 1.0)
    add_at(buf, wood_tap(sr, pitch=860.0, dur=0.042, cavity=0.0, hardness=0.78, pitch_drop=0.04), sr, 0.001, 0.38)
    add_at(buf, marimba_note(sr, NOTES["F4"], dur=0.105, brightness=0.42, warmth=0.95), sr, 0.002, 0.34)
    buf = apply_room_reverb_mono(buf, sr, wet=0.08, rt60=0.18)
    buf = master_audio(buf, sr, target_peak=0.70, fade_in_ms=1.0, fade_out_ms=18.0)
    reports.append(write_wav_mono(SFX_DIR / "place.wav", buf, sr))

    # 3. merge (44.1 kHz, 0.205s): Signature rosewood marimba + crystal glass bloom (F5)
    sr = 44100
    buf = np.zeros(int(round(0.205 * sr)))
    add_at(buf, wood_tap(sr, pitch=560.0, dur=0.055, cavity=0.0, hardness=0.48), sr, 0.0, 0.34)
    add_at(buf, marimba_note(sr, NOTES["F5"], dur=0.195, brightness=0.72, warmth=0.90), sr, 0.0, 1.00)
    add_at(buf, crystal_bell(sr, NOTES["F6"], dur=0.190, shimmer=0.60), sr, 0.004, 0.44)
    add_at(buf, marimba_note(sr, NOTES["C5"], dur=0.170, brightness=0.25, warmth=0.85), sr, 0.0, 0.26)
    buf = apply_room_reverb_mono(buf, sr, wet=0.13, rt60=0.24)
    buf = master_audio(buf, sr, target_peak=0.68, fade_in_ms=1.4, fade_out_ms=26.0)
    reports.append(write_wav_mono(SFX_DIR / "merge.wav", buf, sr))

    # 4. line (44.1 kHz, 0.285s): Lush rolled Fmaj marimba + sparkling crystal sweep
    sr = 44100
    buf = np.zeros(int(round(0.285 * sr)))
    add_at(buf, wood_tap(sr, pitch=390.0, dur=0.085, cavity=174.6, hardness=0.55), sr, 0.0, 0.45)
    for delay, note, m_gain, c_gain in [
        (0.000, "F5", 0.92, 0.38),
        (0.022, "A5", 0.85, 0.46),
        (0.044, "C6", 0.82, 0.56),
        (0.068, "F6", 0.42, 0.52),
    ]:
        rem = 0.280 - delay
        add_at(buf, marimba_note(sr, NOTES[note], dur=rem, brightness=0.78, warmth=0.88), sr, delay, m_gain)
        add_at(buf, crystal_bell(sr, NOTES[note], dur=rem, shimmer=0.72), sr, delay + 0.003, c_gain)
    buf = apply_room_reverb_mono(buf, sr, wet=0.16, rt60=0.28)
    buf = master_audio(buf, sr, target_peak=0.70, fade_in_ms=1.4, fade_out_ms=34.0)
    reports.append(write_wav_mono(SFX_DIR / "line.wav", buf, sr))

    # 5. invalid (24 kHz, 0.155s): Soft polite double muted hollow-wood tap ("tuk-tok")
    sr = 24000
    buf = np.zeros(int(round(0.155 * sr)))
    add_at(buf, wood_tap(sr, pitch=295.0, dur=0.065, cavity=150.0, hardness=0.45, pitch_drop=0.14), sr, 0.0, 0.88)
    add_at(buf, wood_tap(sr, pitch=228.0, dur=0.082, cavity=122.0, hardness=0.38, pitch_drop=0.16), sr, 0.062, 0.78)
    buf = apply_room_reverb_mono(buf, sr, wet=0.06, rt60=0.14)
    buf = master_audio(buf, sr, target_peak=0.64, fade_in_ms=1.5, fade_out_ms=22.0)
    reports.append(write_wav_mono(SFX_DIR / "invalid.wav", buf, sr))

    # 6. slide (24 kHz, 0.255s): Silky lacquered wooden tiles gliding along maple track + warm settle
    sr = 24000
    n = int(round(0.255 * sr))
    t = np.arange(n, dtype=np.float64) / sr
    buf = np.zeros(n)
    # Velvety soft low-passed air glide (no harsh sandpapery hiss)
    raw = lowpass(RNG.standard_normal(n), sr, 1800.0, order=2)
    swoosh_hi = bandpass(raw, sr, 520.0, 1350.0, order=2) * np.exp(-((t - 0.055) / 0.042) ** 2)
    swoosh_lo = bandpass(raw, sr, 200.0, 620.0, order=2) * np.exp(-((t - 0.115) / 0.058) ** 2)
    buf += 0.22 * swoosh_hi + 0.28 * swoosh_lo
    # Smooth cascading maple wood-tile brush ticks (pentatonic descent)
    for dt, note, p, g in [
        (0.008, "G5", 760.0, 0.42),
        (0.036, "F5", 660.0, 0.48),
        (0.066, "D5", 560.0, 0.54),
        (0.098, "C5", 470.0, 0.58),
        (0.130, "A4", 390.0, 0.62),
    ]:
        add_at(buf, wood_tap(sr, pitch=p, dur=0.042, cavity=p * 0.44, hardness=0.52), sr, dt, g * 0.85)
        add_at(buf, marimba_note(sr, NOTES[note], dur=0.080, brightness=0.35, warmth=0.90), sr, dt, g * 0.42)
    # Cushioned walnut end-stop settle
    add_at(buf, wood_tap(sr, pitch=315.0, dur=0.095, cavity=150.0, hardness=0.62, pitch_drop=0.10), sr, 0.158, 0.92)
    buf = apply_room_reverb_mono(buf, sr, wet=0.11, rt60=0.20)
    buf = master_audio(buf, sr, target_peak=0.66, fade_in_ms=2.5, fade_out_ms=34.0)
    reports.append(write_wav_mono(SFX_DIR / "slide.wav", buf, sr))

    # 7. pati (24 kHz, 0.400s): Sparkling kalimba + crystal coin twinkle (C6 -> E6 -> G6 -> C7)
    sr = 24000
    buf = np.zeros(int(round(0.400 * sr)))
    for dt, note, g in [(0.000, "C6", 0.78), (0.052, "E6", 0.84), (0.104, "G6", 0.90), (0.160, "C7", 0.95)]:
        rem = 0.395 - dt
        add_at(buf, kalimba_note(sr, NOTES[note] * 0.5, dur=rem), sr, dt, g * 0.45)
        add_at(buf, crystal_bell(sr, NOTES[note], dur=rem, shimmer=0.80), sr, dt, g)
    buf = apply_room_reverb_mono(buf, sr, wet=0.18, rt60=0.34)
    buf = master_audio(buf, sr, target_peak=0.66, fade_in_ms=1.5, fade_out_ms=42.0)
    reports.append(write_wav_mono(SFX_DIR / "pati.wav", buf, sr))

    # 8. level (24 kHz, 0.580s): Triumphant rosewood marimba + celesta rising chord bloom
    sr = 24000
    buf = np.zeros(int(round(0.580 * sr)))
    for dt, note, mg, cg in [
        (0.000, "F4", 0.85, 0.18),
        (0.055, "A4", 0.88, 0.26),
        (0.110, "C5", 0.92, 0.36),
        (0.165, "F5", 0.96, 0.52),
        (0.225, "A5", 0.85, 0.68),
        (0.285, "C6", 0.72, 0.82),
    ]:
        rem = 0.575 - dt
        add_at(buf, marimba_note(sr, NOTES[note], dur=rem, brightness=0.76, warmth=0.92), sr, dt, mg)
        add_at(buf, crystal_bell(sr, NOTES[note], dur=rem, shimmer=0.72), sr, dt + 0.004, cg)
    buf = apply_room_reverb_mono(buf, sr, wet=0.20, rt60=0.42)
    buf = master_audio(buf, sr, target_peak=0.68, fade_in_ms=2.0, fade_out_ms=55.0)
    reports.append(write_wav_mono(SFX_DIR / "level.wav", buf, sr))

    # 9. over (24 kHz, 0.680s): Cozy, gentle descending marimba & music-box twilight cadence
    sr = 24000
    buf = np.zeros(int(round(0.680 * sr)))
    for dt, note, mg, cg in [
        (0.000, "A4", 0.88, 0.32),
        (0.125, "G4", 0.84, 0.28),
        (0.255, "F4", 0.82, 0.25),
        (0.390, "D4", 0.78, 0.22),
        (0.395, "A3", 0.55, 0.00),
    ]:
        rem = 0.675 - dt
        add_at(buf, marimba_note(sr, NOTES[note], dur=rem, brightness=0.42, warmth=1.0), sr, dt, mg)
        if cg > 0:
            add_at(buf, crystal_bell(sr, NOTES[note] * 2.0, dur=rem, shimmer=0.45), sr, dt + 0.004, cg)
    buf = apply_room_reverb_mono(buf, sr, wet=0.20, rt60=0.44)
    buf = master_audio(buf, sr, target_peak=0.62, fade_in_ms=2.5, fade_out_ms=68.0)
    reports.append(write_wav_mono(SFX_DIR / "over.wav", buf, sr))

    return reports


# =============================================================================
# CHANNEL 2: 8 MUSICAL CELEBRATION MOTIFS & PET CHEERS (44.1 kHz Stereo OGG)
# =============================================================================

def build_celebrations() -> list[dict]:
    sr = 44100
    reports = []

    # 1. ready (0.44s): Warm inviting kalimba & marimba pickup ("Açılış esintisi")
    buf = np.zeros((2, int(round(0.44 * sr))))
    for dt, note, pan in [(0.00, "C5", -0.22), (0.09, "F5", 0.05), (0.18, "A5", 0.25)]:
        rem = 0.43 - dt
        add_stereo(buf, kalimba_note(sr, NOTES[note], dur=rem), sr, dt, 0.72, pan)
        add_stereo(buf, marimba_note(sr, NOTES[note], dur=rem, brightness=0.62), sr, dt, 0.64, -pan * 0.4)
    buf = apply_room_reverb_stereo(buf, sr, wet=0.18, rt60=0.38)
    buf = master_audio(buf, sr, target_peak=0.76, fade_in_ms=2.0, fade_out_ms=48.0)
    reports.append(write_ogg_stereo(VOICE_DIR / "melody-ready.ogg", buf, sr))

    # 2. begin (0.66s): Blooming sunlit Fmaj9 harp/marimba + tiny cheerful pet hello ("Oyun başlangıcı")
    buf = np.zeros((2, int(round(0.66 * sr))))
    for dt, note, pan, cg in [
        (0.00, "F4", -0.35, 0.15),
        (0.04, "A4", -0.15, 0.25),
        (0.08, "C5", 0.08, 0.38),
        (0.12, "G5", 0.24, 0.52),
        (0.17, "C6", 0.36, 0.65),
    ]:
        rem = 0.65 - dt
        add_stereo(buf, marimba_note(sr, NOTES[note], dur=rem, brightness=0.72, warmth=0.95), sr, dt, 0.72, pan)
        add_stereo(buf, crystal_bell(sr, NOTES[note], dur=rem, shimmer=0.68), sr, dt + 0.004, cg, -pan * 0.5)
    # Tiny joyful welcome chirp
    add_stereo(buf, pet_chirp(sr, NOTES["A5"], NOTES["D6"], NOTES["C6"], dur=0.14, breath=0.08), sr, 0.20, 0.36, 0.15)
    buf = apply_room_reverb_stereo(buf, sr, wet=0.22, rt60=0.46)
    buf = master_audio(buf, sr, target_peak=0.78, fade_in_ms=2.0, fade_out_ms=65.0)
    reports.append(write_ogg_stereo(VOICE_DIR / "melody-begin.ogg", buf, sr))

    # 3. combo (0.76s): Streak 1 — Joyful marimba triad + Poyraz fox playful double-chirp ("1. seri · Neşeli tını")
    buf = np.zeros((2, int(round(0.76 * sr))))
    for dt, note, pan in [(0.00, "F5", -0.28), (0.075, "A5", 0.0), (0.150, "C6", 0.28)]:
        rem = 0.75 - dt
        add_stereo(buf, marimba_note(sr, NOTES[note], dur=rem, brightness=0.78), sr, dt, 0.78, pan)
        add_stereo(buf, crystal_bell(sr, NOTES[note], dur=rem, shimmer=0.70), sr, dt + 0.003, 0.48, -pan * 0.5)
    add_stereo(buf, marimba_note(sr, NOTES["F4"], dur=0.55, brightness=0.35, warmth=1.0), sr, 0.0, 0.50, -0.1)
    # Playful Poyraz double ocarina chirp
    add_stereo(buf, pet_chirp(sr, NOTES["G5"], NOTES["A5"], NOTES["A5"], dur=0.12, breath=0.06), sr, 0.22, 0.34, -0.18)
    add_stereo(buf, pet_chirp(sr, NOTES["A5"], NOTES["D6"], NOTES["C6"], dur=0.16, breath=0.06), sr, 0.33, 0.38, 0.20)
    buf = apply_room_reverb_stereo(buf, sr, wet=0.22, rt60=0.46)
    buf = master_audio(buf, sr, target_peak=0.80, fade_in_ms=2.0, fade_out_ms=70.0)
    reports.append(write_ogg_stereo(VOICE_DIR / "melody-combo.ogg", buf, sr))

    # 4. flawless_victory (0.98s): Streak 2 — Shimmering crystal waterfall + Bilge owl warm harmonic chime ("2. seri · Kristal şelale")
    buf = np.zeros((2, int(round(0.98 * sr))))
    run = [("F5", -0.42), ("G5", -0.24), ("A5", -0.06), ("C6", 0.12), ("D6", 0.28), ("F6", 0.42)]
    for i, (note, pan) in enumerate(run):
        dt = i * 0.062
        rem = 0.96 - dt
        add_stereo(buf, kalimba_note(sr, NOTES[note] * 0.5, dur=rem), sr, dt, 0.46, pan * 0.7)
        add_stereo(buf, marimba_note(sr, NOTES[note], dur=rem, brightness=0.76), sr, dt, 0.65, pan)
        add_stereo(buf, crystal_bell(sr, NOTES[note], dur=rem, shimmer=0.82), sr, dt + 0.004, 0.62, -pan * 0.4)
    # Warm harmonic Bilge owl coo glow on top
    add_stereo(buf, pet_chirp(sr, NOTES["F5"], NOTES["A5"], NOTES["A5"], dur=0.16, breath=0.11), sr, 0.38, 0.34, -0.22)
    add_stereo(buf, pet_chirp(sr, NOTES["A5"], NOTES["C6"], NOTES["C6"], dur=0.22, breath=0.10), sr, 0.50, 0.38, 0.22)
    add_stereo(buf, crystal_bell(sr, NOTES["A6"], dur=0.45, shimmer=0.85), sr, 0.40, 0.32, 0.0)
    buf = apply_room_reverb_stereo(buf, sr, wet=0.24, rt60=0.52)
    buf = master_audio(buf, sr, target_peak=0.82, fade_in_ms=2.0, fade_out_ms=85.0)
    reports.append(write_ogg_stereo(VOICE_DIR / "melody-flawless_victory.ogg", buf, sr))

    # 5. winner (1.56s): Streak 3 & 2048 Goal — Full sunlit marimba & crystal fanfare + happy companion chorus ("3. seri · Büyük fanfar")
    buf = np.zeros((2, int(round(1.56 * sr))))
    # Warm resonant wooden bass foundation (F3 -> G3 -> C4 -> F4)
    for dt, note in [(0.00, "F3"), (0.24, "G3"), (0.46, "C4"), (0.64, "F4")]:
        add_stereo(buf, marimba_note(sr, NOTES[note], dur=0.82, brightness=0.36, warmth=1.0), sr, dt, 0.62, 0.0)
    # Rising triumphant marimba & crystal melody
    melody = [
        (0.00, "F5", -0.35, 0.72),
        (0.08, "A5", -0.15, 0.75),
        (0.16, "C6", 0.12, 0.80),
        (0.26, "G5", -0.25, 0.72),
        (0.35, "A5", 0.00, 0.78),
        (0.45, "C6", 0.22, 0.85),
        (0.56, "D6", -0.12, 0.84),
        (0.66, "F6", 0.00, 1.00),
    ]
    for dt, note, pan, g in melody:
        rem = 1.54 - dt
        add_stereo(buf, marimba_note(sr, NOTES[note], dur=rem, brightness=0.82, warmth=0.92), sr, dt, g * 0.76, pan)
        add_stereo(buf, crystal_bell(sr, NOTES[note], dur=rem, shimmer=0.84), sr, dt + 0.003, g * 0.64, -pan * 0.5)
    # Final glowing Fmaj9 crystal chord + sparkling Fındık companion trill
    for dt, note, pan in [(0.68, "A5", -0.45), (0.71, "C6", 0.45), (0.74, "G6", -0.25), (0.78, "A6", 0.25)]:
        add_stereo(buf, crystal_bell(sr, NOTES[note], dur=1.52 - dt, shimmer=0.86), sr, dt, 0.44, pan)
    for dt, f1, f2, f3, pan in [
        (0.76, NOTES["A5"], NOTES["C6"], NOTES["C6"], -0.22),
        (0.85, NOTES["C6"], NOTES["D6"], NOTES["D6"], 0.18),
        (0.95, NOTES["D6"], NOTES["F6"], NOTES["F6"], 0.00),
    ]:
        add_stereo(buf, pet_chirp(sr, f1, f2, f3, dur=0.14, breath=0.06), sr, dt, 0.28, pan)
    buf = apply_room_reverb_stereo(buf, sr, wet=0.25, rt60=0.62)
    buf = master_audio(buf, sr, target_peak=0.84, fade_in_ms=2.0, fade_out_ms=145.0)
    reports.append(write_ogg_stereo(VOICE_DIR / "melody-winner.ogg", buf, sr))

    # 6. level_up (1.44s): Heartwarming companion upgrade fanfare + joyful pet celebration ("Pet seviye coşkusu")
    buf = np.zeros((2, int(round(1.44 * sr))))
    arp = [
        (0.00, "F4", -0.35), (0.065, "A4", -0.20), (0.130, "C5", -0.05),
        (0.195, "F5", 0.10), (0.260, "G5", 0.25), (0.330, "A5", -0.15),
        (0.410, "C6", 0.18), (0.500, "F6", 0.00),
    ]
    for dt, note, pan in arp:
        rem = 1.42 - dt
        add_stereo(buf, kalimba_note(sr, NOTES[note], dur=rem), sr, dt, 0.52, pan * 0.8)
        add_stereo(buf, marimba_note(sr, NOTES[note], dur=rem, brightness=0.80), sr, dt, 0.70, pan)
        add_stereo(buf, crystal_bell(sr, NOTES[note], dur=rem, shimmer=0.82), sr, dt + 0.003, 0.56, -pan * 0.4)
    # Adorable celebratory pet cheer duo at the summit
    add_stereo(buf, pet_chirp(sr, NOTES["G5"], NOTES["A5"], NOTES["A5"], dur=0.13, breath=0.06), sr, 0.56, 0.36, -0.20)
    add_stereo(buf, pet_chirp(sr, NOTES["A5"], NOTES["C6"], NOTES["C6"], dur=0.20, breath=0.06), sr, 0.69, 0.40, 0.20)
    add_stereo(buf, crystal_bell(sr, NOTES["C7"], dur=0.68, shimmer=0.85), sr, 0.72, 0.28, 0.0)
    buf = apply_room_reverb_stereo(buf, sr, wet=0.24, rt60=0.58)
    buf = master_audio(buf, sr, target_peak=0.82, fade_in_ms=2.0, fade_out_ms=135.0)
    reports.append(write_ogg_stereo(VOICE_DIR / "melody-level_up.ogg", buf, sr))

    # 7. new_highscore (1.36s): Golden radiant crown cascade ("Yeni rekor parıltısı")
    buf = np.zeros((2, int(round(1.36 * sr))))
    crown = [
        (0.00, "C5", -0.40), (0.06, "F5", -0.25), (0.12, "G5", -0.10), (0.18, "A5", 0.05),
        (0.24, "C6", 0.20), (0.31, "E6", 0.35), (0.39, "F6", 0.00), (0.48, "A6", -0.20), (0.56, "C7", 0.20),
    ]
    for dt, note, pan in crown:
        rem = 1.34 - dt
        if NOTES[note] <= 1400.0:
            add_stereo(buf, marimba_note(sr, NOTES[note], dur=rem, brightness=0.82), sr, dt, 0.62, pan)
        add_stereo(buf, crystal_bell(sr, NOTES[note], dur=rem, shimmer=0.90), sr, dt, 0.68, -pan * 0.5)
    add_stereo(buf, marimba_note(sr, NOTES["F4"], dur=0.95, brightness=0.35, warmth=1.0), sr, 0.39, 0.58, 0.0)
    add_stereo(buf, pet_chirp(sr, NOTES["A5"], NOTES["D6"], NOTES["C6"], dur=0.18, breath=0.06), sr, 0.52, 0.28, 0.0)
    buf = apply_room_reverb_stereo(buf, sr, wet=0.26, rt60=0.60)
    buf = master_audio(buf, sr, target_peak=0.82, fade_in_ms=2.0, fade_out_ms=125.0)
    reports.append(write_ogg_stereo(VOICE_DIR / "melody-new_highscore.ogg", buf, sr))

    # 8. game_over (1.26s): Warm comforting sunset marimba & kalimba lullaby ("Sakin kapanış")
    buf = np.zeros((2, int(round(1.26 * sr))))
    cadence = [
        (0.00, "A5", -0.25, 0.72),
        (0.16, "G5", -0.08, 0.68),
        (0.32, "F5", 0.12, 0.66),
        (0.49, "D5", 0.25, 0.64),
        (0.66, "C5", 0.00, 0.72),
    ]
    for dt, note, pan, g in cadence:
        rem = 1.24 - dt
        add_stereo(buf, marimba_note(sr, NOTES[note], dur=rem, brightness=0.42, warmth=1.0), sr, dt, g, pan)
        add_stereo(buf, kalimba_note(sr, NOTES[note], dur=rem), sr, dt + 0.006, g * 0.38, -pan * 0.5)
    # Gentle warm resting F4 + A4 chord underneath final note
    add_stereo(buf, marimba_note(sr, NOTES["F4"], dur=0.60, brightness=0.28, warmth=1.0), sr, 0.65, 0.58, -0.20)
    add_stereo(buf, crystal_bell(sr, NOTES["A5"], dur=0.56, shimmer=0.42), sr, 0.68, 0.24, 0.20)
    buf = apply_room_reverb_stereo(buf, sr, wet=0.23, rt60=0.54)
    buf = master_audio(buf, sr, target_peak=0.72, fade_in_ms=3.0, fade_out_ms=135.0)
    reports.append(write_ogg_stereo(VOICE_DIR / "melody-game_over.ogg", buf, sr))

    return reports


def main() -> None:
    print("Generating Blok 2048 — Warm Wood, Marimba & Crystal Sound Pack...")
    fx_reports = build_effects()
    cel_reports = build_celebrations()

    print("\n[Effects — assets/sfx/*.wav]")
    total_fx = 0
    for r in fx_reports:
        total_fx += r["bytes"]
        print(
            f"  {r['name']:14s} {r['sr']:5d} Hz  {r['dur']:.3f}s  "
            f"peak={r['peak']:.3f}  first={r['first']:+.5f}  last={r['last']:+.5f}  {r['bytes']:6d} B"
        )
    print(f"  Total WAV bytes: {total_fx:,}")

    print("\n[Celebrations — assets/voice/melody-*.ogg]")
    total_cel = 0
    for r in cel_reports:
        total_cel += r["bytes"]
        print(f"  {r['name']:28s} {r['sr']:5d} Hz  {r['dur']:.3f}s  peak={r['peak']:.3f}  {r['bytes']:6d} B")
    print(f"  Total OGG bytes: {total_cel:,}")


if __name__ == "__main__":
    main()
