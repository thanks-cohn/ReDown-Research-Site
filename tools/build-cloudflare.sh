#!/usr/bin/env bash
set -euo pipefail
if ! command -v ffmpeg >/dev/null || [ ! -f /usr/share/fonts/truetype/dejavu/DejaVuSans.ttf ]; then
  if command -v sudo >/dev/null; then
    sudo apt-get update
    sudo apt-get install -y ffmpeg fonts-dejavu-core
  else
    echo 'Missing ffmpeg/DejaVu prerequisites; refusing incomplete release' >&2
    exit 1
  fi
fi
python -m pip install Pillow==13.0.0 reportlab==4.4.9
python tools/generate.py
python tools/hydrate-photos.py
node tools/build-catalog.mjs
node tools/verify-search-contract.mjs
node tools/check-release.mjs
