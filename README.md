# ReDown Research Laboratory

[Open the deployed lab](https://thanks-cohn.github.io/ReDown-Research-Site/)

GitHub Pages builds from the pinned Open Images photographic inventory in data/canonical-photos.json.gz. The compressed manifest is versioned with the source and carries each photograph's stable ID, title, individual credit, license, semantic evidence and byte checksums. Original photos are Open Images JPEGs, with verified photo-only WebP thumbnails and a small PNG/WebP capture set.

The technical fixture generator produces video, audio and document experiments. The Pages build checks the entire photographic inventory, rejects unapproved sources and stale image files, materializes SHA-256-verified derivatives, and regenerates the catalog and evidence exports. The build cache is optional and each cached derivative is rechecked.

See the deployed [inventory](https://thanks-cohn.github.io/ReDown-Research-Site/inventory.json), [verification report](https://thanks-cohn.github.io/ReDown-Research-Site/VERIFICATION.md), [machine vision guide](https://thanks-cohn.github.io/ReDown-Research-Site/MACHINE-VISION.md), and [release checksums](https://thanks-cohn.github.io/ReDown-Research-Site/release-checksums.json).

## Build locally

Use Node.js 24, Python 3.12, Pillow 13.0.0, ReportLab 4.4.9, FFmpeg and DejaVu Sans.

```sh
python tools/generate.py
python tools/hydrate-photos.py
node tools/build-catalog.mjs
node tools/verify-search-contract.mjs
node tools/check-release.mjs
python -m http.server 8000 --directory dist
```

The optional `--source-cache` argument accepts a directory of pinned JPEGs by dataset ID for an offline build. The same integrity checks apply to cache and upstream bytes.
