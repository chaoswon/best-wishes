#!/bin/sh
# Mux the H5 flow film with its 120 BPM soundtrack, then make poster + contact sheet.
set -eu
cd "$(dirname "$0")"

SILENT="out/h5-promo-silent.mp4"
AUDIO="out/h5-soundtrack.wav"
FINAL="out/starlit-gift-h5-1080p.mp4"

if [ ! -f "$SILENT" ]; then
  echo "missing $SILENT — run: node render.mjs --page h5.html --out $SILENT" >&2
  exit 1
fi
if [ ! -f "$AUDIO" ]; then
  echo "missing $AUDIO — run: python3 h5_audio.py" >&2
  exit 1
fi

echo "[mux + 1080p encode] $FINAL"
ffmpeg -y -hide_banner -loglevel error \
  -i "$SILENT" -i "$AUDIO" \
  -vf "scale=1920:1080:flags=lanczos" \
  -c:v libx264 -preset medium -crf 21 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -ar 48000 \
  -af "loudnorm=I=-14:TP=-1.0:LRA=9,highshelf=g=-1.0:f=9000" \
  -shortest -movflags +faststart "$FINAL"

echo "[720p] out/starlit-gift-h5-720p.mp4"
ffmpeg -y -hide_banner -loglevel error -i "$FINAL" \
  -vf "scale=1280:720:flags=lanczos" \
  -c:v libx264 -preset medium -crf 21 -pix_fmt yuv420p \
  -c:a copy -movflags +faststart out/starlit-gift-h5-720p.mp4

echo "[poster] out/h5-poster.jpg"
ffmpeg -y -hide_banner -loglevel error -ss 24.2 -i "$FINAL" -frames:v 1 -q:v 2 out/h5-poster.jpg

echo "[contact] out/h5-contact-sheet.jpg"
ffmpeg -y -hide_banner -loglevel error -i "$FINAL" \
  -vf "fps=1,scale=320:-1,tile=8x8" -frames:v 1 out/h5-contact-sheet.jpg

echo "[probe]"
ffprobe -v error -show_entries format=duration,size,bit_rate \
  -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames \
  -of default=nw=1 "$FINAL"
echo "[frames]"
ffprobe -v error -count_frames -select_streams v:0 \
  -show_entries stream=nb_read_frames -of default=nw=1 "$FINAL"
