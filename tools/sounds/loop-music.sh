#!/usr/bin/env bash
# Make a generated music track loop without a seam: the last FADE seconds are crossfaded into the
# first FADE seconds, so the end of the file runs straight into its start. Needs ffmpeg.
#
#   tools/sounds/loop-music.sh asset-packs/default/sounds/forge-music.mp3
set -euo pipefail
FADE=4
for file in "$@"; do
  length=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$file")
  body_end=$(awk -v l="$length" -v f="$FADE" 'BEGIN { printf "%.3f", l - f }')
  tmp="${file%.mp3}.loop.mp3"
  ffmpeg -hide_banner -loglevel error -y -i "$file" -filter_complex \
    "[0:a]atrim=0:${FADE},asetpts=PTS-STARTPTS[head];
     [0:a]atrim=${FADE}:${body_end},asetpts=PTS-STARTPTS[body];
     [0:a]atrim=${body_end},asetpts=PTS-STARTPTS[tail];
     [tail][head]acrossfade=d=${FADE}:c1=qsin:c2=qsin[seam];
     [body][seam]concat=n=2:v=0:a=1[out]" \
    -map "[out]" -b:a 128k "$tmp"
  mv "$tmp" "$file"
  echo "looped $file"
done
