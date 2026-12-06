#!/bin/bash
# Cuts demoreel's fixed PangeAI intro (3 s) and "Created with PangeAI" outro (5 s) off a silent build
# (hv.py build --no-music), lays the music under it from START seconds into the track, levels it,
# and fades picture and music out over the last second.
# Usage: finish.sh <built.mp4> <out.mp4> <music.mp3> [START=0] [keep-intro]
set -e
IN=$1; OUT=$2; MUS=$3; START=${4:-0}; SS=3.0; [ "$5" = "keep-intro" ] && SS=0
TOTAL=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$IN")
LEN=$(python3 -c "print(round($TOTAL - 5.0 - $SS, 3))"); FO=$(python3 -c "print(round($LEN - 1.0, 3))")
ffmpeg -y -v error -ss $SS -t $LEN -i "$IN" -ss $START -t $LEN -i "$MUS" \
  -filter_complex "[0:v]fade=t=out:st=$FO:d=1[v];[1:a]loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:d=0.15,afade=t=out:st=$FO:d=1[a]" \
  -map "[v]" -map "[a]" -c:v libx264 -crf 17 -preset medium -pix_fmt yuv420p -c:a aac -b:a 256k -ar 48000 -movflags +faststart -t $LEN "$OUT"
echo "$OUT  $LEN s"
