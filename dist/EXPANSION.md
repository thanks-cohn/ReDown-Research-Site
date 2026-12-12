# Inventory expansion and loading

Version 1.0.0

## Add resources

Use **Resources → Add resources**. For a single URL set its title, category and optional thumbnail. For bulk imports use a JSON array, an object with a resources array, or a UTF-8 CSV with a url header. CSV supports quotes, escaped quotes and multiline values. Separate array values in CSV with a vertical bar.

| Field | Contract |
|---|---|
| id | Uppercase IMG, VID, AUD or DOC followed by a hyphen and at least three digits. Unspecified local IDs start at 100000. |
| url, thumbnail | Direct HTTP(S) resource URLs. Only url is required. An absent thumbnail gets a format tile and delays the original until preview. |
| title, description, category, subject, format, mime, filename | Search and display fields. Categories are Images, Videos, Audio and Documents. |
| width, height, size_bytes, sha256 | Optional original-file expectations. Imports preserve supplied expectations without verifying the bytes. |
| tags, related_ids, scenarios, source, license | Classification, provenance and related-card metadata. |

Imports reject duplicate IDs and commit batches atomically to browser IndexedDB. Use Export additions to download browser-local rows. To publish them, review licensing, URLs and file integrity, merge reviewed rows into dist/inventory.json, and run **node tools/build-catalog.mjs**. This regenerates the lean catalog, metadata shards, search tests and checksums. Keep permanent IDs and paths unchanged, assign a new fixture ID to newly versioned bytes, and bump the version when the shared baseline changes. Update scenarios and navigation if adding experimental coverage. Extra rows consume the same layout and search architecture. A new category needs a tab, filters, ID prefix and a preview renderer if its media behavior differs.

The GitHub Pages build recreates the authored v1 fixtures before generating the catalog. NASA external asset metadata comes from the checked-in publisher snapshot at tools/nasa-images.json. The catalog records the NASA archive identifier and source record URL. To recreate the original v1 baseline run **python tools/generate.py** before merging new rows. Its dependencies are Pillow, ReportLab, FFmpeg and DejaVu Sans. Encoded bytes may vary across versions. Use the recorded digest for the assets that actually ship.

## Loading architecture

One small asynchronous fetch retrieves the complete lean text catalog. A Worker precomputes searchable strings. Repeated keystrokes are debounced by 65 ms, and stale Worker responses are discarded. There are no query-time HTTP requests. Worker errors fall back to local main-thread search.

The initial frontier is calculated from the available viewport, the candidate aspect ratios and estimated visible rows. It is bounded to 10–15 when enough matches exist. An IntersectionObserver assigns WebP thumbnail URLs only near the viewport. Stable tile heights reserve image space. The scroll sentinel and a manual button extend the frontier in small batches. After the window threshold, row spacers preserve scroll height while off-screen cards are released. A separate scroll pane owns the previews.

Opening a preview fetches its original and one small detail shard. Details use a bounded 12-shard memory cache. Switching previews aborts unfinished detail and text requests. Related cards render asynchronously using the already fetched catalog. More adds up to four at each activation. Stable URLs let the browser and host manage HTTP caching. The site does not install a service worker or persist media. Browser-managed media requests already in flight can outlive a replaced preview.

| Setting in dist/loading.js | Default | Effect |
|---|---:|---|
| minInitial | 10 | Initial lower bound |
| maxInitial | 15 | Initial upper bound |
| initialBufferRows | 1 | Extra row allowance in the initial estimate |
| batchSize | 12 | Cards added per progressive step |
| nextBatchDistancePx | 280 | Sentinel prefetch distance |
| thumbnailDistancePx | 180 | Thumbnail fetch lead distance |
| windowThreshold | 60 | Frontier above which DOM virtualization applies |
| overscanRows | 3 | Mounted buffer rows outside each viewport edge |
| compactCardMinWidth | 140 | Baseline small-screen column width |
| standardCardMinWidth | 183 | Baseline desktop column width |
| maxColumns | 8 | Grid column cap |

Row and tile heights are configured separately in dist/styles.css. For comparable performance results, record browser, viewport, hardware, catalog version, network conditions, thresholds and peak mounted card count for cold and warm runs.
