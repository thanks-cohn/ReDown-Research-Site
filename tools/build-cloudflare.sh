#!/usr/bin/env bash
set -euo pipefail
# Cloudflare Pages builds are unprivileged. Use packaged encoder and font.
python -m pip install Pillow==13.0.0 reportlab==4.4.9 imageio-ffmpeg==0.6.0 matplotlib==3.10.8
REDOWN_PORTABLE_VIDEO=1 python tools/generate.py
python tools/hydrate-photos.py
node tools/build-catalog.mjs
node tools/verify-search-contract.mjs
node tools/check-release.mjs
