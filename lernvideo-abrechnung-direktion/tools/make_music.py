#!/usr/bin/env python3
"""Erzeugt eine ruhige, lizenzfreie Hintergrundmusik (synthetisch, numpy).

Weiche Flächenakkorde (C – Am – F – G) plus ein leises Glocken-Arpeggio.
Aufruf: python3 tools/make_music.py <dauer_sekunden> <ausgabe.wav>
"""
import sys
import wave

import numpy as np

SR = 44100
BPM = 84
BEAT = 60 / BPM
CHORDS = [  # Grundton + Akkordtöne (MIDI)
    [48, 60, 64, 67], [45, 57, 60, 64], [41, 57, 60, 65], [43, 55, 59, 62],
]


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def tone(f, dur, attack, release, harmonics=((1, 1.0), (2, 0.25), (3, 0.08))):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = sum(a * np.sin(2 * np.pi * f * h * t + 0.3 * h) for h, a in harmonics)
    env = np.minimum(1, t / attack) * np.minimum(1, (dur - t) / release).clip(0, 1)
    return s * env


def main():
    total = float(sys.argv[1])
    out = sys.argv[2]
    n = int((total + 2) * SR)
    L = np.zeros(n)
    R = np.zeros(n)
    bar = 4 * BEAT * 2  # jeder Akkord 2 Takte
    t = 0.0
    k = 0
    while t < total + 2:
        chord = CHORDS[k % len(CHORDS)]
        i = int(t * SR)
        for j, m in enumerate(chord):
            pad = tone(hz(m), bar + 1.5, 1.2, 1.4) * (0.16 if j == 0 else 0.09)
            e = min(n, i + len(pad))
            pan = 0.35 + 0.3 * (j / 3)
            L[i:e] += pad[: e - i] * (1 - pan)
            R[i:e] += pad[: e - i] * pan
        # Arpeggio in Achteln, sehr leise
        arp = [chord[1] + 12, chord[2] + 12, chord[3] + 12, chord[2] + 12]
        for b in range(16):
            ti = int((t + b * BEAT / 2) * SR)
            if ti >= n:
                break
            note = tone(hz(arp[b % 4]), 1.2, 0.005, 1.15, ((1, 1.0), (4, 0.12)))
            note *= np.exp(-np.arange(len(note)) / SR * 3.5) * 0.05
            e = min(n, ti + len(note))
            side = 0.3 if b % 2 else 0.7
            L[ti:e] += note[: e - ti] * side
            R[ti:e] += note[: e - ti] * (1 - side)
        t += bar
        k += 1
    # einfacher Tiefpass (gleitender Mittelwert) für weichen Klang
    ker = np.ones(6) / 6
    L = np.convolve(L, ker, "same")
    R = np.convolve(R, ker, "same")
    st = np.stack([L, R], 1)[: int(total * SR)]
    fade_in, fade_out = int(2 * SR), int(4 * SR)
    st[:fade_in] *= np.linspace(0, 1, fade_in)[:, None]
    st[-fade_out:] *= np.linspace(1, 0, fade_out)[:, None]
    st = st / np.abs(st).max() * 0.8
    with wave.open(out, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes((st * 32767).astype(np.int16).tobytes())


if __name__ == "__main__":
    main()
