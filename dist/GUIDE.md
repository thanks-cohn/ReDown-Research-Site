# ReDown Research Laboratory

Version 1.0.0

| Category | Records | Contents |
|---|---:|---|
| Images | 1,005 | 500 NASA archive images, 504 authored originals and one intentional alias |
| Videos | 12 | Silent H.264 MP4 with numbered frames |
| Audio | 12 | Generated PCM WAV tones |
| Documents | 14 | PDF, TXT, CSV, JSON and ZIP, including one intentionally absent PDF |

The original CC0 illustrations cover landscapes, animals, architecture, objects and abstract subjects. Their direct paths are relative to the site origin. The authored fixtures are bundled. The NASA collection uses its own published titles, media URLs and source records. No NASA API is needed at runtime.

## Browse and capture

1. Open Resources. The Images tab is selected by default. Choose All to search across categories. Search by title, format, category, fixture ID or description. Search includes unrendered records. Enter submits and focuses the results. Clear resets the text. Press Down from search to focus a matching suggestion. Select it to search by the exact ID and open its preview.
2. Select a category or combine it with a filter chip. Changing category preserves the query and resets the chip. Empty results show a message and the count shows the total.
3. Scroll the results pane to reveal more records or use Load more results. After the virtualization threshold, off-screen cards may be removed from the DOM.
4. Click a card to open its preview. Scroll each pane by moving the pointer over it. Desktop panes sit beside each other. Narrow screens stack them. Use Escape or the close button to restore the grid.
5. Right-click an actual thumbnail to capture its small WebP. Right-click the large image to capture the original. Clicking the large image opens the direct URL. Open direct resource opens the file in a new tab. Download asks the browser to save the original. Imported cross-origin resources depend on browser and host headers.
6. Open Fixture metadata for filename, declared MIME, dimensions, byte count and SHA-256. Imported metadata is unverified.
7. Click one of the four related cards to replace the selected preview. More appends four at a time up to 16, when available.
8. Deep links such as #library/IMG-001 find the fixture and open its preview.

Exact normalized titles and IDs rank first, then title matches, keyword matches and terms distributed through searchable fields. Each term must appear for a match. Diacritics, case and punctuation normalize away. Ties use ascending IDs. The search-tests JSON supplies predefined ordered baselines.

## Experimental routes

| Route | Expected behavior |
|---|---|
| #test-screenshot | Three compositions carry stable IDs, a distinct color and markers 01–04. |
| #test-burst | Choose a 50–10,000 ms interval and 1–300 s duration. Start changes numbered frames and UTC timestamps. Stop freezes and Reset returns to frame 0000. |
| #test-navigation | Visit a nested gallery, follow one of eight numbered scroll markers or open a deep-linked fixture. Browser Back follows the URL fragment history. |
| #test-manifest | Download neutral JSON samples including an intentionally malformed one. |
| #test-failure | Inspect the missing PDF, invalid JSON, invalid ZIP and zero-byte text. |
| #exports | Download the inventory, navigation directory, search vectors, scenarios, checksum table and guides. |

## Match captured bytes independently

Record the fixture ID, capture or frame ID and timestamp. Compare the downloaded bytes against checksums.json. On Windows, run **certutil -hashfile FILENAME SHA256**. On Linux run **sha256sum FILENAME**. Use the same original URL when comparing a local save, Google Drive object or the ReDown internal trace. A thumbnail is a different file with different bytes. The lab does not require ReDown or PyAutoGUI.

## Portable hosting

Serve dist/ with a standard HTTP server. From the source root, **python -m http.server 8000 --directory dist** works on a system with Python. Open http://localhost:8000/. No package installation or build is needed. Serve JS, JSON, SVG, WebP, MP4 and WAV with normal MIME mappings. Configure the host to return a 404 for missing resources. The source has no Sites runtime dependency.
