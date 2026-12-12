# ReDown Research Laboratory operating guide

Photographic inventory version 2.0.0.

## First capture campaign

1. Open Resources. Images opens by default and loads only the first small group. Select All to search every category.
2. Pick a query from search-tests.json and keep its category and filter settings. Compare returned fixture IDs in order against the provided vector. Use exact fixture IDs for independent actions when two photographs share an equally correct description.
3. Click the intended card and read the fixture ID in the preview. The card image is a small WebP thumbnail. Right-click the large preview or open its direct resource to capture active fixture bytes. Select Original dataset JPEG when you specifically need the JPEG source for a PNG or WebP variant.
4. Verify the filename, byte size, MIME and SHA-256 in checksums.json. Compare a file saved using ReDown against the URLs' correct digest. Originals and thumbnails have different digests. Use **certutil -hashfile FILENAME SHA256** on Windows or **sha256sum FILENAME** on Linux.
5. Scroll the preview separately for tags, exact counts and source details. The first four related cards appear in the preview. More loads up to four more on each activation. Click one to change the preview. Escape or Close restores the results.
6. Use the screenshot, burst, navigation, manifest and failure routes to exercise the original experimental controls. The numbered screenshot targets and frame clocks are intentionally outside the photo catalog.

## Search syntax

| Syntax | Behavior |
|---|---|
| dogs | Ordinary keyword with common plural aliases |
| "two dogs" | Exact normalized phrase inside a field |
| dogs -cats | Exclude rows matching cats |
| dogs OR cats | Match either branch |
| filetype:jpeg | Exact active format |
| site:flickr.com | Match a source domain or its subdomains |
| imagesize:1024x683 | Exact active dimensions |
| type:image count:dog=2 | Images whose annotations establish exactly two dogs |
| type:image tag:animals sort:id | Force ID order for the animals tag |
| id:IMG-001 | No results because the old synthetic ID is retired |

The first seven examples use established Google-style conventions. Type, id, tag, count and sort are laboratory extensions. There is no space after the colon. Unknown counts are missing values. Neither plural phrasing nor a model guess alone can establish an exact count. Tabs and chips further narrow the search, and all indexed resources participate even if currently unmounted. See search-contract.json for exact parsing, rank order and more combinations.

## Blind semantic audit

1. Give the observation agent only verification-input.json and the image bytes. Use the held-out split when assessing model performance. A human or model examining these inputs must not see expected titles, captions or metadata. An image captioner can describe subjects and activities. A detector can return classes and boxes. A separate image-text similarity model may compare the images with the sealed references after the observations are frozen.
2. Store observations as a JSON object with a resources array. Each result can include id, caption, objects, counts, colors, relations, image_text_similarity, perceptual_hash, sha256 and uncertainties. Use arrays of strings for labels, integer values for known counts and relations with subject, relationship and object. Omit unknown counts rather than writing zero. Use canonical object labels wherever your model supports them.
3. Compare after the observation file is frozen. Run **node tools/compare-visual-observations.mjs dist/semantic-ground-truth.json observations.json**. The comparator emits object recall, Jaccard scores, lexical caption similarity, optional independently supplied image-text scores, hash differences and explicit discrepancies. Low lexical overlap alone can reflect paraphrasing. Review disagreement against the actual photo.
4. For acquisition comparisons, the published perceptual hash uses a 32 × 32 luminance resize, a low-frequency 8 × 8 DCT, excludes the DC term, and sets bits above the median. The companion difference hash uses horizontal differences in a 9 × 8 luminance resize. Compare these separately from SHA-256. Use the dataset JPEG for a canonical perceptual comparison.
5. Audit all splits for ongoing integrity. Record inventory version, tool/model identity, date, URL status, byte digest and uncertainty. Keep the held-out result file separate from training inputs.

## Exports

The Exports tab contains the full inventory, semantic references, blind input manifest, search contract, search vectors, checksums, routes, scenarios, retired IDs and verification report. The portable static site can be served over HTTP from its dist directory. Browser interactions require no ChatGPT plugin and ordinary search runs locally.
