# ReDown Research Laboratory

A static browser fixture lab for ReDown Mini regression campaigns. The published catalog contains 1,005 image entries, including 500 NASA images and one deliberate alias, and 38 video, audio and document entries.

- [Fixture inventory](dist/inventory.json)
- [Fixture checksums](dist/checksums.json)
- [Operating guide](dist/GUIDE.md)
- [Expansion and loading settings](dist/EXPANSION.md)
- [Known limitations](dist/LIMITATIONS.md)

Serve the repository's dist directory over HTTP. Run **python -m http.server 8000 --directory dist** from the repository root for a local preview. GitHub Pages publishes dist via the workflow.

The NASA collection uses its published image titles, direct image and thumbnail URLs, and source records. See the [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Build the authored fixtures with Python, Pillow, ReportLab and FFmpeg, then run **node tools/build-catalog.mjs** before serving the source checkout locally. The GitHub workflow runs those steps automatically.
