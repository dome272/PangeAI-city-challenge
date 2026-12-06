#!/bin/bash
# Records every shot in film/shots into the demoreel work folder, two at a time.
cd "$(dirname "$0")/.."
OUT=${OUT:-pangeai-video/rec}; mkdir -p "$OUT"
ls shots/${1:-*}.json | xargs -P ${PAR:-2} -I{} sh -c 'n=$(basename {} .json); node tools/record_twin.cjs {} '"$OUT"'/$n.mp4 > '"$OUT"'/$n.log 2>&1'
