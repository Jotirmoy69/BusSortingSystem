"""Split a single sequential ElevenLabs recording using its clip manifest."""

from __future__ import annotations

import json
import math
import re
import sys
from pathlib import Path

import av
import numpy as np


SOURCE = Path(sys.argv[1])
MANIFEST = Path(sys.argv[2])
OUTPUT = Path(sys.argv[3])


def syllable_weight(text: str) -> float:
    bengali_vowels = "অআইঈউঊঋএঐওঔ"
    vowel_marks = "ািীুূৃেৈোৌ"
    syllables = sum(char in bengali_vowels or char in vowel_marks for char in text)
    words = len(text.split())
    return max(1.0, syllables + 0.55 * max(0, words - 1))


def safe_filename(label: str) -> str:
    cleaned = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", label).strip(" .")
    return cleaned or "clip"


def read_audio(path: Path) -> tuple[np.ndarray, int]:
    container = av.open(str(path))
    stream = container.streams.audio[0]
    rate = stream.rate
    chunks = [frame.to_ndarray().astype(np.float32).reshape(-1) for frame in container.decode(stream)]
    container.close()
    return np.concatenate(chunks), rate


def silence_candidates(samples: np.ndarray, rate: int) -> list[tuple[float, float]]:
    window = max(1, round(rate * 0.02))
    usable = len(samples) - (len(samples) % window)
    frames = samples[:usable].reshape(-1, window)
    rms = np.sqrt(np.mean(np.square(frames), axis=1))
    db = 20 * np.log10(rms + 1e-12)
    quiet = db < -38

    starts = np.flatnonzero(quiet & ~np.r_[False, quiet[:-1]])
    ends = np.flatnonzero(quiet & ~np.r_[quiet[1:], False]) + 1
    raw = [(float(a * window / rate), float(b * window / rate))
           for a, b in zip(starts, ends) if b - a >= 3]

    merged: list[list[float]] = []
    for start, end in raw:
        if merged and start - merged[-1][1] < 0.10:
            merged[-1][1] = end
        else:
            merged.append([start, end])
    return [(start, end) for start, end in merged]


def choose_boundaries(entries: list[dict], gaps: list[tuple[float, float]], duration: float) -> list[float]:
    # Boundaries are placed at silence centers. Dynamic programming matches the
    # clip duration sequence to approximate Bengali syllable lengths while
    # favoring longer, cleaner gaps.
    margin = min(0.06, duration / 100)
    candidates = [(margin, 0.0)]
    candidates.extend((((a + b) / 2, b - a) for a, b in gaps
                       if a > margin and b < duration - margin))
    candidates.append((duration - margin, 0.0))
    candidates.sort(key=lambda item: item[0])

    weights = np.array([syllable_weight(entry["text"]) for entry in entries], dtype=np.float64)
    expected = weights / weights.sum() * (duration - 2 * margin)
    n = len(entries)
    m = len(candidates)
    cost = np.full((n + 1, m), np.inf)
    previous = np.full((n + 1, m), -1, dtype=np.int32)
    cost[0, 0] = 0.0
    times = np.array([item[0] for item in candidates])

    for clip_index in range(1, n + 1):
        target = float(expected[clip_index - 1])
        for end_index in range(clip_index, m - (n - clip_index)):
            end_time, gap_length = candidates[end_index]
            best = math.inf
            best_start = -1
            for start_index in range(clip_index - 1, end_index):
                start_cost = cost[clip_index - 1, start_index]
                if not math.isfinite(start_cost):
                    continue
                span = end_time - times[start_index]
                if span < 0.34 or span > max(3.5, target * 3.2):
                    continue
                duration_cost = (math.log(span / target) / 0.34) ** 2
                gap_cost = 0.0 if clip_index == n else max(0.0, 0.16 - gap_length) * 2.0
                total = start_cost + duration_cost + gap_cost
                if total < best:
                    best = total
                    best_start = start_index
            cost[clip_index, end_index] = best
            previous[clip_index, end_index] = best_start

    if not math.isfinite(float(cost[n, m - 1])):
        raise RuntimeError("Could not align all manifest entries with audio pause candidates.")

    indices = [m - 1]
    for clip_index in range(n, 0, -1):
        indices.append(int(previous[clip_index, indices[-1]]))
    indices.reverse()
    return [candidates[index][0] for index in indices]


def trim_silence(samples: np.ndarray, rate: int, start: float, end: float) -> np.ndarray:
    left = max(0, int(start * rate))
    right = min(len(samples), int(end * rate))
    segment = samples[left:right]
    if not len(segment):
        raise RuntimeError("A generated clip has no audio samples.")
    frame = max(1, round(rate * 0.01))
    threshold = 10 ** (-46 / 20)
    rms = [float(np.sqrt(np.mean(segment[i:i + frame] ** 2)))
           for i in range(0, len(segment), frame) if len(segment[i:i + frame])]
    active = [i for i, value in enumerate(rms) if value >= threshold]
    if active:
        keep_left = max(0, active[0] * frame - round(rate * 0.012))
        keep_right = min(len(segment), (active[-1] + 1) * frame + round(rate * 0.012))
        segment = segment[keep_left:keep_right]

    fade = min(round(rate * 0.006), len(segment) // 4)
    if fade > 0:
        segment[:fade] *= np.linspace(0.0, 1.0, fade, dtype=np.float32)
        segment[-fade:] *= np.linspace(1.0, 0.0, fade, dtype=np.float32)
    return segment


def write_mp3(samples: np.ndarray, rate: int, destination: Path) -> None:
    output = av.open(str(destination), mode="w", format="mp3")
    stream = output.add_stream("libmp3lame", rate=rate)
    stream.layout = "mono"
    chunk_size = 1152
    for offset in range(0, len(samples), chunk_size):
        chunk = samples[offset:offset + chunk_size]
        if len(chunk) < chunk_size:
            chunk = np.pad(chunk, (0, chunk_size - len(chunk)))
        frame = av.AudioFrame.from_ndarray(chunk[np.newaxis, :], format="fltp", layout="mono")
        frame.sample_rate = rate
        for packet in stream.encode(frame):
            output.mux(packet)
    for packet in stream.encode(None):
        output.mux(packet)
    output.close()


manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
entries = manifest["entries"]
samples, sample_rate = read_audio(SOURCE)
duration = len(samples) / sample_rate
gaps = silence_candidates(samples, sample_rate)
boundaries = choose_boundaries(entries, gaps, duration)

OUTPUT.mkdir(parents=True, exist_ok=True)
rows = []
for index, entry in enumerate(entries):
    start, end = boundaries[index], boundaries[index + 1]
    clip = trim_silence(samples, sample_rate, start, end)
    filename = safe_filename(entry["label"]) + ".mp3"
    write_mp3(clip, sample_rate, OUTPUT / filename)
    rows.append({
        **entry,
        "filename": filename,
        "sourceStartSeconds": round(start, 3),
        "sourceEndSeconds": round(end, 3),
        "clipDurationSeconds": round(len(clip) / sample_rate, 3),
    })

(OUTPUT / "manifest.json").write_text(
    json.dumps({"source": SOURCE.name, "entries": rows}, ensure_ascii=False, indent=2),
    encoding="utf-8",
)
print(json.dumps({"clips": len(rows), "duration": round(duration, 3), "pauseCandidates": len(gaps), "output": str(OUTPUT)}, ensure_ascii=False))
