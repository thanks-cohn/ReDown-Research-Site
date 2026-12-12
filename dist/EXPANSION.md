# Expanding the photographic inventory

Version 2.0.0.

Use Add resources to stage an image URL or import JSON/CSV. Image submissions are stored locally in the browser for review and excluded from search until officially admitted. Export additions to retrieve those submissions. Audio, video and document imports remain browser-local and searchable.

## Photo admission standard

1. Start from a real photograph with a stable direct URL and clear reuse terms. Preserve the original caption or title, source page, photographer credit, and license. The published Open Images subset uses CC BY 2.0 image credits recorded by the dataset.
2. Fetch the exact chosen resource over HTTPS and decode it. Record framed dimensions, MIME, byte size and SHA-256. For browser-ready photo derivatives, record the source URL and byte evidence separately and link both.
3. Require positive visible-object agreement between independent evidence sources. Start with human-verified labels, human bounding boxes and an independently authored visual description. Corroborate supported primary subjects with an image-only detector. Where a reference count is stated, validate it against individual eligible boxes and preserve any detector disagreement. Leave counts absent when ambiguous.
4. Use a focal subject as the title anchor. Add a count, color or position only when corroborated. Admit 3–6 useful semantic tags. Keep evidence and references in the semantic export, and omit them from the blind input.
5. Check duplicates globally before assigning a split. Preserve already issued fixture IDs. New OI IDs use IMG- followed by the first 10 uppercase hexadecimal characters of the immutable 16-character Open Images ID. Verify those prefixes are collision-free. For a new source use a distinct permanent suffix scheme and reject collisions. Never recycle retired IDs. Keep the full source ID in the record.
6. Review the proposed data against the existing corpus. Replace the pinned compressed photo manifest at data/canonical-photos.json.gz only as part of a deliberate inventory release. Preserve prior IDs in the retirement register. The acquisition evidence is in data/photo-audit.json.

GitHub Pages rebuilds the catalog from the pinned photo manifest. The technical generator outputs video, audio and document fixtures. The derivative step takes verified originals and requires regenerated thumbnails and format variants to match the pinned digests. Warm builds reuse cached derivatives after rechecking those digests. Run the build and verification steps from the repository README for a local test.

## Browser performance

The catalog is one asynchronous text fetch. A Web Worker normalizes and searches all entries. Debouncing reduces rapid query work, and results carry request IDs to ignore stale replies. The initial render targets 10–15 cards, bounded by viewport and image aspect ratios. Small thumbnail requests begin near the viewport and originals wait for the preview. The result sentinel progressively reveals small batches and the row window releases offscreen card elements. Preview metadata is loaded in separate small shards.

| Setting in dist/loading.js | Default |
|---|---:|
| minInitial | 10 |
| maxInitial | 15 |
| initialBufferRows | 1 |
| batchSize | 12 |
| nextBatchDistancePx | 280 |
| thumbnailDistancePx | 180 |
| windowThreshold | 60 |
| overscanRows | 3 |
| compactCardMinWidth | 140 |
| standardCardMinWidth | 183 |
| maxColumns | 8 |

For repeatable results record viewport, browser, cache condition, hardware, catalog version and loading thresholds. Use cold and warm runs. The static application and local search have no external AI dependency.
