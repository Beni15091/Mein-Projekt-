#!/usr/bin/env python3
"""Erzeugt die KI-Sprecherstimme (offline, Piper TTS) und die Timing-Datei.

Ablauf:
  1. content/narration.json lesen (Sprechertext, pro Folie in Abschnitte geteilt)
  2. Jeden Abschnitt mit Piper synthetisieren (Beträge -> Zahlwörter)
  3. Abschnitte mit Pausen zu einer Spur zusammensetzen -> build/voice.wav
  4. assets/js/timing.js schreiben (Folienstart, -dauer, Cue-Zeiten je Abschnitt)
  5. SPRECHERTEXT.md mit Zeitmarken schreiben

Aufruf:  python3 tools/build_audio.py --voice /pfad/de_DE-thorsten-high.onnx
"""
import argparse
import json
import re
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
LEAD_IN = 0.55     # Sekunden Stille am Folienanfang (Übergang)
GAP = 0.35         # Pause zwischen zwei Abschnitten
TAIL = 0.7         # Pause am Folienende

# ---------------------------------------------------------------- Zahlwörter
_ONES = ["null", "ein", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun",
         "zehn", "elf", "zwölf", "dreizehn", "vierzehn", "fünfzehn", "sechzehn",
         "siebzehn", "achtzehn", "neunzehn"]
_TENS = ["", "", "zwanzig", "dreißig", "vierzig", "fünfzig", "sechzig", "siebzig",
         "achtzig", "neunzig"]


def _below_100(n: int) -> str:
    if n < 20:
        return _ONES[n]
    t, o = divmod(n, 10)
    return _TENS[t] if o == 0 else f"{_ONES[o]}und{_TENS[t]}"


def _below_1000(n: int) -> str:
    h, r = divmod(n, 100)
    out = f"{_ONES[h]}hundert" if h else ""
    if r:
        out += _below_100(r)
    return out


def zahl_in_worten(n: int) -> str:
    if n == 0:
        return "null"
    th, r = divmod(n, 1000)
    out = f"{_below_1000(th)}tausend" if th else ""
    if r:
        out += _below_1000(r)
    if out.endswith("ein"):
        out += "s"
    return out


def fuer_sprache(text: str) -> str:
    """Bereitet den Anzeigetext für die Stimme auf."""
    text = re.sub(r"(\d{1,3}(?:\.\d{3})*)\s*€",
                  lambda m: zahl_in_worten(int(m.group(1).replace(".", ""))) + " Euro", text)
    text = text.replace("–", ",")
    return text


# ---------------------------------------------------------------- Synthese
def synth(voice, text: str, length_scale: float):
    import io
    from piper import SynthesisConfig
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        voice.synthesize_wav(text, wf, syn_config=SynthesisConfig(
            length_scale=length_scale, noise_scale=0.6, noise_w_scale=0.8, sentence_silence=0.25))
    buf.seek(0)
    with wave.open(buf, "rb") as wf:
        sr = wf.getframerate()
        data = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    # Stille am Anfang/Ende abschneiden
    idx = np.where(np.abs(data) > 0.01)[0]
    if len(idx):
        data = data[max(0, idx[0] - int(0.03 * sr)): idx[-1] + int(0.08 * sr)]
    return data, sr


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", required=True, help="Pfad zum Piper-Stimmmodell (.onnx)")
    ap.add_argument("--length-scale", type=float, default=1.08, help=">1 = langsamer")
    args = ap.parse_args()

    from piper import PiperVoice
    voice = PiperVoice.load(args.voice)
    script = json.loads((ROOT / "content/narration.json").read_text(encoding="utf-8"))

    build = ROOT / "build"
    build.mkdir(exist_ok=True)
    sr = voice.config.sample_rate
    track = []
    t = 0.0
    timing = {"slides": []}

    def add_silence(sec):
        nonlocal t
        track.append(np.zeros(int(round(sec * sr)), dtype=np.float32))
        t += round(sec * sr) / sr

    for slide in script["slides"]:
        start = t
        cues = []
        add_silence(LEAD_IN)
        for i, seg in enumerate(slide["segments"]):
            if i:
                add_silence(GAP)
            cues.append(round(t - start, 3))
            audio, _ = synth(voice, fuer_sprache(seg), args.length_scale)
            track.append(audio)
            t += len(audio) / sr
        add_silence(TAIL)
        timing["slides"].append({"id": slide["id"], "start": round(start, 3),
                                 "dur": round(t - start, 3), "cues": cues})
        print(f"{slide['id']:8s} {t - start:6.2f}s")

    timing["total"] = round(t, 3)
    full = np.concatenate(track)
    full = full / max(1e-6, np.abs(full).max()) * 0.89
    with wave.open(str(build / "voice.wav"), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes((full * 32767).astype(np.int16).tobytes())

    (ROOT / "assets/js/timing.js").write_text(
        "// automatisch erzeugt von tools/build_audio.py – nicht von Hand bearbeiten\n"
        "window.TIMING = " + json.dumps(timing, indent=1) + ";\n", encoding="utf-8")

    # Sprechertext mit Zeitmarken
    def mmss(x):
        return f"{int(x // 60)}:{int(x % 60):02d}"
    lines = [f"# Sprechertext – {script['title']}", "",
             f"Beispielunternehmen: **{script['company']}** · KI-Stimme: Piper „{script['voice']}“ (offline) · "
             f"Gesamtlänge: **{mmss(timing['total'])} min**", ""]
    for n, (slide, tm) in enumerate(zip(script["slides"], timing["slides"]), 1):
        lines += [f"## Folie {n} – {slide['heading']}  ·  {mmss(tm['start'])}–{mmss(tm['start'] + tm['dur'])}", ""]
        lines += [f"> {seg}" + "  " for seg in slide["segments"]]
        lines.append("")
    (ROOT / "SPRECHERTEXT.md").write_text("\n".join(lines), encoding="utf-8")
    print(f"Gesamt: {timing['total']:.1f}s")


if __name__ == "__main__":
    main()
