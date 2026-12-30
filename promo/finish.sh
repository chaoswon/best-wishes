#!/bin/sh
# Mux the rendered picture with the soundtrack, then write poster + contact sheet.
set -eu
cd "$(dirname "$0")"

SILENT="out/starlit-promo-silent.mp4"
AUDIO="out/soundtrack.wav"
FINAL="out/starlit-gift-promo.mp4"

if [ ! -f "$SILENT" ]; then
  echo "missing $SILENT — run: node render.mjs --out $SILENT" >&2
  exit 1
fi
if [ ! -f "$AUDIO" ]; then
  echo "missing $AUDIO — run: python3 audio.py" >&2
  exit 1
fi

echo "[mux] $FINAL"
ffmpeg -y -hide_banner -loglevel error \
  -i "$SILENT" -i "$AUDIO" \
  -c:v copy -c:a aac -b:a 192k -ar 48000 \
  -af "loudnorm=I=-14:TP=-1.0:LRA=9,highshelf=g=-1.2:f=9000" \
  -shortest -movflags +faststart "$FINAL"

echo "[720p] out/starlit-gift-promo-720p.mp4"
ffmpeg -y -hide_banner -loglevel error -i "$FINAL" \
  -vf "scale=1280:720:flags=lanczos" \
  -c:v libx264 -preset medium -crf 21 -pix_fmt yuv420p \
  -c:a copy -movflags +faststart out/starlit-gift-promo-720p.mp4

echo "[poster] out/poster.jpg"
ffmpeg -y -hide_banner -loglevel error -ss 43.5 -i "$FINAL" -frames:v 1 -q:v 2 out/poster.jpg

echo "[contact] out/contact-sheet.jpg"
ffmpeg -y -hide_banner -loglevel error -i "$FINAL" \
  -vf "fps=1,scale=320:-1,tile=8x7" -frames:v 1 out/contact-sheet.jpg

echo "[probe]"
ffprobe -v error -show_entries format=duration,size,bit_rate \
  -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames \
  -of default=nw=1 "$FINAL"
echo "[frames]"
ffprobe -v error -count_frames -select_streams v:0 \
  -show_entries stream=nb_read_frames -of default=nw=1 "$FINAL"
