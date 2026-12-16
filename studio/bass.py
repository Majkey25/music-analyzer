from itertools import pairwise
from pathlib import Path

import librosa
import numpy as np
from scipy.ndimage import gaussian_filter1d, median_filter
from scipy.signal import find_peaks

from .notation import Note


def transcribe(path: Path, minimum: int, maximum: int) -> list[Note]:
    """Transcribe a single bass line by combining harmonics and attack changes."""
    rate = 5512
    signal, _ = librosa.load(path, sr=rate)
    if not len(signal) or float(np.max(np.abs(signal))) < 1e-6:
        return []
    hop = 55
    window = 661
    fft = 4096
    scale = hop / rate
    pitches = np.arange(max(12, minimum), min(maximum, 96) + 1)
    if not len(pitches):
        return []
    hz = 440 * 2 ** ((pitches - 69) / 12)
    harmonics = np.rint(hz[:, None] * np.arange(1, 11)[None, :] * fft / rate).astype(int)
    safe_bins = np.minimum(harmonics, fft // 2)
    valid = harmonics <= fft // 2
    padded = np.pad(signal, (window // 2, window // 2))
    frames = np.lib.stride_tricks.sliding_window_view(padded, window)[::hop]
    window_shape = np.hanning(window)
    bands: list[np.ndarray] = []
    labels: list[np.ndarray] = []
    levels: list[np.ndarray] = []
    for index in range(0, len(frames), 1000):
        block = frames[index:index + 1000]
        # A short, centered envelope locates the edges of a pluck. The longer
        # spectrum window above is needed to distinguish low fundamentals.
        center = block[:, window // 2 - 2 * hop:window // 2 + 2 * hop]
        levels.append(np.sqrt(np.mean(center**2, axis=1)))
        power = np.abs(np.fft.rfft(block * window_shape, n=fft)) ** 2
        bands.append(np.stack([
            np.sqrt(power[:, lo:hi].sum(axis=1))
            for lo, hi in [(16, 80), (80, 170), (170, 360), (360, 740), (740, 1470)]
        ], axis=1))
        grid = power[:, safe_bins] * valid
        odd = grid[:, :, ::2].sum(axis=-1)
        even = grid[:, :, 1::2].sum(axis=-1)
        # Subharmonic candidates with only even partials describe a note an
        # octave too low. A lone strong upper partial also isn't enough.
        score = (grid.sum(axis=-1) - .48 * grid.max(axis=-1))
        score *= .18 + .82 * np.minimum(1, 4 * odd / np.maximum(1e-10, even))
        labels.append(pitches[score.argmax(axis=1)])
    pitch_track = median_filter(np.concatenate(labels), size=5)
    energy = np.concatenate(levels)
    peak = float(energy.max())
    envelope = np.concatenate(bands)
    log = np.log1p(envelope / np.maximum(envelope.max(axis=0) * .025, 1e-7))
    flux = np.maximum(np.diff(log, axis=0, prepend=log[:1]), 0).sum(axis=1)
    flux = gaussian_filter1d(flux, 1.1)
    attacks, _ = find_peaks(flux, height=.095, prominence=.038, distance=6)
    # AAC artifacts and the release of a string can raise spectral flux even
    # while its loudness falls. Only split a held pitch on a renewed attack.
    smooth = gaussian_filter1d(energy, 1.6)
    attacks = attacks[smooth[np.minimum(attacks + 4, len(energy) - 1)] >
                      1.14 * smooth[np.maximum(0, attacks - 4)]]
    sounding = smooth >= peak * .055
    edges = np.flatnonzero(np.diff(np.r_[False, sounding, False]))
    result: list[Note] = []
    for onset, release in edges.reshape(-1, 2).tolist():
        # Centered windows see the pluck slightly early. Refine both edges
        # locally, without applying a global time shift to pitch changes.
        start_frame = min(onset + 2, release - 1)
        end_frame = max(release - 1, start_frame + 1)
        changes = np.flatnonzero(np.diff(pitch_track[start_frame:end_frame])) + start_frame + 1
        first, last = np.searchsorted(attacks, [start_frame, end_frame])
        hits = attacks[first:last] + 2
        boundaries = [start_frame]
        for boundary in np.union1d(changes, hits).tolist():
            if boundary - boundaries[-1] >= 7 and end_frame - boundary >= 7:
                boundaries.append(boundary)
        boundaries.append(end_frame)
        for left, right in pairwise(boundaries):
            if right - left < 6:
                continue
            level = float(energy[left:right].mean())
            counts = np.bincount(pitch_track[left:right], weights=energy[left:right])
            result.append({
                "start": left * scale, "end": min(len(signal) / rate, right * scale),
                "pitch": int(counts.argmax()),
                "velocity": max(1, min(127, round(112 * (level / peak) ** .42))),
            })
    return result
