#!/usr/bin/env bash
# Rebuild all Blender assets, the Cycles contact sheet and the editor thumbnails.
set -euo pipefail
cd "$(dirname "$0")/.."
export XDG_CACHE_HOME="${XDG_CACHE_HOME:-${TMPDIR:-/tmp}/cyber-house-blender}"
export XDG_CONFIG_HOME="$XDG_CACHE_HOME/config"
mkdir -p public/models blender/previews public/art/props
python3 tools/surfaces.py
for script in architecture props people ghost residents phone setpieces venue; do
  blender -b -t "${BLENDER_THREADS:-6}" --python-exit-code 1 --python "blender/$script.py"
done
for model in locker vent doll projector tv strobe scanner cart altar well umbrella desk; do
  ffmpeg -loglevel error -y -i "blender/previews/$model.png" \
    -vf 'scale=180:180:flags=lanczos,pad=300:180:60:0,fillborders=left=60:right=60:mode=smear' \
    -c:v libwebp -quality 90 "public/art/props/$model.webp"
done
bash tools/portraits.sh
python3 tools/contact_sheet.py
if [[ "${1:-}" == "--cover" ]]; then
  python3 tools/wordmark.py
  node tools/raster-title.mjs
  export HAUNTED_TITLE_PNG="${TMPDIR:-/tmp}/house-title-$$.png"
  blender -b -t "${BLENDER_THREADS:-6}" --python-exit-code 1 --python blender/cover.py -- --hero --final
  ffmpeg -loglevel error -y -i "$HAUNTED_TITLE_PNG" -c:v libwebp -quality 95 public/art/cover.webp
  rm -- "$HAUNTED_TITLE_PNG"
fi
