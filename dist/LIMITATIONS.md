# Limitations

Version 1.0.0

- The original ChatGPT Sites deployment is owner-only. The GitHub Pages build serves the updated lab as a standalone site. NASA archive images load over HTTPS from NASA. Their URLs and names are from the publisher and byte lengths and digests are left unverified. The lab stores no ChatGPT credentials and makes no run-time NASA search requests.
- The neutral JSON fixtures have no verified ReDown schema compatibility. Add reviewed compatible examples when they are available.
- Browser support determines MP4, WAV and PDF preview behavior. The ZIP fixtures use direct inspection or download. Text previews are limited to 64 KiB.
- Custom HTTP error codes, delayed headers, throttling, CORS matrices and interrupted transfers require a fixture service. The static suite provides a missing path, malformed JSON, invalid ZIP bytes and available zero-byte text.
- Imported records are local to the browser until reviewed and merged into the published inventory. External servers can deny embedding, direct requests or downloading. Licenses and claimed imported hashes need independent review.
- A 10,000-record catalog still needs a proportional text fetch and Worker index. Media and mounted cards are independently bounded. Physical 4 GB hardware has not been benchmarked. Performance varies with viewport, processor load, catalog size and image decode sizes.
- Burst timestamps show the time a frame was painted into the DOM. Browser scheduling, inactive tabs and CPU load can delay or skip frames.
