"""룰렛의 소리를 만든다. 남의 음원을 쓰지 않고 파형을 직접 짠다.

  python tools/art/sound.py feature/bonus/src/main/res/raw
"""
import subprocess
import sys
from pathlib import Path

import numpy as np

RATE = 44100


def save(wave: np.ndarray, path: Path) -> None:
    wave = wave / np.abs(wave).max() * 0.8
    raw = (wave * 32767).astype("<i2").tobytes()
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-c:a", "libvorbis", "-q:a", "4", str(path)], input=raw, check=True)


def tick() -> np.ndarray:
    """금속 핀이 바늘을 튕기는 짧은 소리. 나무처럼 마른 몸통에 쇳소리를 조금 얹는다."""
    t = np.arange(int(RATE * 0.045)) / RATE
    body = np.sin(2 * np.pi * 1150 * t) * np.exp(-t * 190)
    metal = np.sin(2 * np.pi * 3470 * t) * np.exp(-t * 320) * 0.35
    click = np.random.default_rng(3).normal(size=t.size) * np.exp(-t * 1400) * 0.25
    return (body + metal + click) * np.minimum(1, t / 0.0006)


def bell(freq: float, seconds: float) -> np.ndarray:
    t = np.arange(int(RATE * seconds)) / RATE
    parts = [(1, 1, 3.2), (2.0, 0.42, 5.0), (3.01, 0.2, 7.5), (4.2, 0.09, 11)]
    return sum(a * np.sin(2 * np.pi * freq * m * t) * np.exp(-t * d) for m, a, d in parts) * np.minimum(1, t / 0.004)


def chord(notes: list[tuple[float, float]], seconds: float) -> np.ndarray:
    out = np.zeros(int(RATE * seconds))
    for freq, at in notes:
        start = int(RATE * at)
        note = bell(freq, seconds - at)
        out[start:start + note.size] += note
    fade = int(RATE * 0.15)
    out[-fade:] *= np.linspace(1, 0, fade)
    return out


target = Path(sys.argv[1])
target.mkdir(parents=True, exist_ok=True)
save(tick(), target / "wheel_tick.ogg")
save(chord([(659.3, 0), (830.6, 0.09), (987.8, 0.18)], 1.3), target / "wheel_win.ogg")
save(chord([(659.3, 0), (830.6, 0.1), (987.8, 0.2), (1318.5, 0.34), (1661.2, 0.34)], 2.1), target / "wheel_big_win.ogg")
