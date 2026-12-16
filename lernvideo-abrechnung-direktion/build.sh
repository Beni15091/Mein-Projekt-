#!/usr/bin/env bash
# Baut alles neu: Stimme -> Musik -> Abmischung -> Video -> PDF
# Voraussetzungen: python3 + numpy + piper-tts, node + playwright, ffmpeg
set -euo pipefail
cd "$(dirname "$0")"
VOICE="${VOICE:-voices/de_DE-thorsten-high.onnx}"
if [ ! -f "$VOICE" ]; then
  mkdir -p voices
  B=https://huggingface.co/rhasspy/piper-voices/resolve/main/de/de_DE/thorsten/high
  curl -fL -o voices/de_DE-thorsten-high.onnx      "$B/de_DE-thorsten-high.onnx"
  curl -fL -o voices/de_DE-thorsten-high.onnx.json "$B/de_DE-thorsten-high.onnx.json"
  VOICE=voices/de_DE-thorsten-high.onnx
fi
python3 tools/build_audio.py --voice "$VOICE" --length-scale 1.02
TOTAL=$(node -e "global.window={};require('./assets/js/timing.js');console.log(window.TIMING.total)")
python3 tools/make_music.py "$TOTAL" build/music.wav
ffmpeg -y -v error -i build/voice.wav -i build/music.wav -filter_complex \
 "[0:a]aresample=44100,highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=5:release=80,volume=1.6,aformat=channel_layouts=stereo,asplit=2[v][sc];[1:a]volume=0.075[m];[m][sc]sidechaincompress=threshold=0.03:ratio=3:attack=30:release=500[md];[v][md]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.95,loudnorm=I=-16:TP=-1.5:LRA=11" \
 -ar 44100 -c:a aac -b:a 160k audio/soundtrack.m4a
node tools/render_video.js
node tools/export_pdf.js
