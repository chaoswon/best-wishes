#!/bin/sh
# Mux the immersive vertical cut with its 120 BPM score, then make the 720p copy, poster and contact sheet.
set -eu
cd "$(dirname "$0")"

SILENT="out/v11-silent.mp4"
AUDIO="out/v11-soundtrack.wav"
FINAL="out/starlit-gift-story-1080p.mp4"
P720="out/starlit-gift-story-720p.mp4"

if [ ! -f "$SILENT" ]; then
  echo "missing $SILENT — run: node render.mjs --page v11.html --w 1080 --h 1920 --out $SILENT" >&2
  exit 1
fi
if [ ! -f "$AUDIO" ]; then
  echo "missing $AUDIO — run: python3 v11_audio.py" >&2
  exit 1
fi

# --- 2-pass video at 5.5 Mbps, audio normalised for web playback -----------------
echo "[pass 1]"
ffmpeg -y -hide_banner -loglevel error -i "$SILENT" \
  -c:v libx264 -preset medium -b:v 5500k -maxrate 7000k -bufsize 11000k \
  -pix_fmt yuv420p -pass 1 -passlogfile out/v11pass -an -f mp4 /dev/null

echo "[pass 2 + mux] $FINAL"
ffmpeg -y -hide_banner -loglevel error -i "$SILENT" -i "$AUDIO" \
  -c:v libx264 -preset medium -b:v 5500k -maxrate 7000k -bufsize 11000k \
  -pix_fmt yuv420p -pass 2 -passlogfile out/v11pass \
  -c:a aac -b:a 192k -ar 48000 \
  -af "loudnorm=I=-14:TP=-1.0:LRA=9" \
  -t 61 -movflags +faststart "$FINAL"

echo "[720p] $P720"
ffmpeg -y -hide_banner -loglevel error -i "$FINAL" \
  -vf "scale=720:1280:flags=lanczos" \
  -c:v libx264 -preset medium -crf 23 -pix_fmt yuv420p \
  -c:a copy -movflags +faststart "$P720"

echo "[poster] out/v11-poster.jpg"
ffmpeg -y -hide_banner -loglevel error -ss 10.4 -i "$FINAL" -frames:v 1 -q:v 2 out/v11-poster.jpg

echo "[contact] out/v11-contact-sheet.jpg"
ffmpeg -y -hide_banner -loglevel error -i "$FINAL" \
  -vf "fps=1,scale=216:-1,tile=8x8:padding=4:margin=8:color=0x0b0a08" -frames:v 1 out/v11-contact-sheet.jpg

echo "[probe]"
ffprobe -v error -show_entries format=duration,size,bit_rate \
  -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames \
  -of default=nw=1 "$FINAL"
echo "[frames]"
ffprobe -v error -count_frames -select_streams v:0 \
  -show_entries stream=nb_read_frames -of default=nw=1 "$FINAL"
