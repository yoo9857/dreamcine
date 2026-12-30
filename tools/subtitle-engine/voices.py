"""Tell voices apart by pitch and timbre, without another model.

Good enough as a hint: on five test scenes with music and rain, two lines of one person looked more alike
than lines of two people about nine times out of ten. The translator still decides from the dialogue.
"""
from __future__ import annotations

import numpy as np

RATE = 16000
SHORT = RATE // 2       # a clip under half a second is only compared, it never founds a voice
MOST = 8                # voices told apart in one scene
# How clearly two halves must differ to be two voices. At 0.3 all five men of one scene became a single voice, and
# the speakers decided from it were worse than none. A voice cut in two does less harm than two voices in one.
CLEAR = 0.25
PITCH_WEIGHT = 2.5


def pitch(sound: np.ndarray) -> float | None:
    """Median pitch of the voice in Hz, or None when there is no clear voice."""
    size, hop, low, high = 800, 400, RATE // 400, RATE // 70
    found = []
    for at in range(0, len(sound) - size, hop):
        frame = sound[at:at + size] - sound[at:at + size].mean()
        spectrum = np.fft.rfft(frame * np.hanning(size), 2048)
        wave = np.fft.irfft(np.abs(spectrum) ** 2)[: high + 1]
        if wave[0] <= 1e-4:
            continue
        lag = low + int(np.argmax(wave[low:]))
        if wave[lag] / wave[0] > 0.45:
            found.append(RATE / lag)
    return float(np.median(found)) if len(found) >= 5 else None


def height(hertz: float | None) -> str:
    """Usually a man, usually a woman or a child, or too close to call."""
    if hertz is None or 155 <= hertz <= 175:
        return ""
    return "low" if hertz < 155 else "high"


def _mel_filters() -> np.ndarray:
    mel = np.linspace(2595 * np.log10(1 + 80 / 700), 2595 * np.log10(1 + 7000 / 700), 32)
    edge, bins = 700 * (10 ** (mel / 2595) - 1), np.fft.rfftfreq(512, 1 / RATE)
    return np.array([
        np.clip(np.minimum((bins - edge[i]) / (edge[i + 1] - edge[i]), (edge[i + 2] - bins) / (edge[i + 2] - edge[i + 1])), 0, None)
        for i in range(30)])


FILTERS = _mel_filters()
COSINE = np.cos(np.pi * np.outer(np.arange(1, 20), np.arange(30) + 0.5) / 30)


def timbre(sound: np.ndarray) -> np.ndarray:
    """Average cepstrum of the louder part of the clip: the colour of a voice without its loudness."""
    if len(sound) < 800:
        sound = np.pad(sound, (0, 800 - len(sound)))
    frames = np.lib.stride_tricks.sliding_window_view(sound, 400)[::160] * np.hanning(400)
    power = np.abs(np.fft.rfft(frames, 512)) ** 2
    energy = power.sum(1)
    power = power[energy >= np.percentile(energy, 40)]
    return (np.log(power @ FILTERS.T + 1e-8) @ COSINE.T).mean(0)


def group(clips: list[np.ndarray]) -> list[int]:
    """A voice number for every clip, 0 for the voice that speaks first."""
    hertz = np.array([pitch(clip) or np.nan for clip in clips])
    middle = np.nanmedian(hertz) if not np.isnan(hertz).all() else 150.0
    height = np.log(np.where(np.isnan(hertz), middle, hertz))
    colour = np.array([timbre(clip) for clip in clips])
    solid = [len(clip) >= SHORT for clip in clips]
    # The first cut falls between men and women. What tells two men apart only shows inside their half.
    parts, waiting = [], [list(range(len(clips)))]
    while waiting:
        part = waiting.pop()
        halves = split([i for i in part if solid[i]], height, colour) if len(parts) + len(waiting) < MOST - 1 else None
        if halves is None:
            parts.append(part)
            continue
        distance = distances(part, height, colour)
        place = {i: n for n, i in enumerate(part)}
        for i in part:
            if not solid[i]:
                nearest = min(halves, key=lambda half: distance[place[i]][[place[k] for k in half if solid[k]]].mean())
                nearest.append(i)
        waiting += halves
    label = {i: n for n, part in enumerate(parts) for i in part}
    order = list(dict.fromkeys(label[i] for i in range(len(clips))))
    return [order.index(label[i]) for i in range(len(clips))]


def distances(part: list[int], height: np.ndarray, colour: np.ndarray) -> np.ndarray:
    """Pitch is one number against nineteen, and the more telling one, so it weighs more."""
    tone, high = colour[part], height[part]
    points = np.column_stack([
        (tone - tone.mean(0)) / (tone.std(0) + 1e-6), PITCH_WEIGHT * (high - high.mean())[:, None] / (high.std() + 1e-6)])
    points /= np.linalg.norm(points, axis=1, keepdims=True) + 1e-9
    return 1 - points @ points.T


def split(part: list[int], height: np.ndarray, colour: np.ndarray) -> list[list[int]] | None:
    """Two halves by average linkage, or None when they are not clearly two voices."""
    if len(part) < 6:
        return None
    far = distances(part, height, colour)
    groups = [[n] for n in range(len(part))]
    while len(groups) > 2:
        one, two = min(
            ((a, b) for a in range(len(groups)) for b in range(a + 1, len(groups))),
            key=lambda pair: far[np.ix_(groups[pair[0]], groups[pair[1]])].mean())
        groups = [g for n, g in enumerate(groups) if n not in (one, two)] + [groups[one] + groups[two]]
    if min(len(g) for g in groups) < 2 or silhouette(far, groups) < CLEAR:
        return None
    return [[part[n] for n in g] for g in groups]


def silhouette(far: np.ndarray, parts: list[list[int]]) -> float:
    """How much closer each clip is to its own voice than to the next one."""
    values = []
    for number, part in enumerate(parts):
        for i in part:
            if len(part) == 1:
                values.append(0.0)
                continue
            own = far[i][part].sum() / (len(part) - 1)
            other = min(far[i][p].mean() for n, p in enumerate(parts) if n != number)
            values.append((other - own) / max(own, other, 1e-9))
    return float(np.mean(values))
