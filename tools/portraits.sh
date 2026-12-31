#!/usr/bin/env bash
# Three short-lens shots of the articulated characters in the 407 set.
set -euo pipefail
cd "$(dirname "$0")/.."
export HOUSE_PORTRAITS
HOUSE_PORTRAITS=$(mktemp -d)
trap 'rm -rf -- "$HOUSE_PORTRAITS"' EXIT
mkdir -p public/art/cast
for model in ghost paper crawler; do
  blender -b -t "${BLENDER_THREADS:-6}" --python-exit-code 1 --python blender/residents.py -- --portraits "$model"
  ffmpeg -loglevel error -y -i "$HOUSE_PORTRAITS/$model-portrait.png" -c:v libwebp -quality 94 "public/art/cast/$model.webp"
done
