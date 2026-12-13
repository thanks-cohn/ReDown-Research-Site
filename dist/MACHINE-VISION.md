# Machine Vision and photograph navigation

Machine Vision is off on first visit. Click anywhere on the **Machine Vision** button to toggle it, including the text and padding. Its label, size and position are the same in both states. A tinted background shows when it is enabled. The browser stores the preference for each site. Accessibility clients can read its pressed state.

## Recognition

The solid outlines below are three CSS pixels thick. Zoom scales them with the page. Markers are decorative and pointer-transparent. Use the edges of a coherent rectangle to distinguish a marker from pixels inside a photograph.

| Region | Color | Hex |
|---|---|---|
| Loaded photograph thumbnail | Bright green | #00D62F |
| Photo title and fixture ID | Bright blue | #0088FF |
| Loaded expanded original | Magenta | #FF00A8 |
| Expanded photo viewer | Purple | #9B00FF |
| Loaded original status square near Close | Yellow | #FFE000 |

Green follows the actual thumbnail rectangle. A cropped thumbnail fills its tile. A contained thumbnail follows its fitted photo and excludes the surrounding padding. Magenta follows the loaded original's centered, aspect-fitted bounds, using its natural dimensions. In both cases the center of the rectangle is on the native image element. Use native right-click to acquire either representation. The outlines reserve no layout space and disappear when Machine Vision is switched off.

## Keyboard and window title

Use Left and Right in an expanded photograph to traverse the current ordered photographic search results. At either end the next key wraps to the opposite end. Navigation uses the full result list regardless of how many thumbnails are loaded or mounted. If a related photograph is outside that list, Right enters at the first result and Left enters at the last. An empty result list has no destination, and a one-photo list already showing that photograph does not reopen it. The arrows are ignored in editable controls and when combined with modifier keys.

- Catalog: `Bungle Research Lab | CATALOG`
- Expanded: `Bungle Research Lab | EXPANDED | <fixture-id> | <position>/<photo-total> | <state>`
- When enabled, the title ends with ` | MACHINE VISION`.
- Position is one-based, and is zero when the expanded photograph is outside the current results.
- `LOADING` starts with selection, `READY` follows a successful load of the currently selected original, and `UNAVAILABLE` means its load failed or the fixture is marked missing. Older image and metadata operations cannot set the new selection's title state.

See [machine-vision-checksums.json](machine-vision-checksums.json) for SHA-256 values of the changed deployment files.

## Verification

- Traversal logic checked every one of the 1,040 ordered image entries in both directions, plus filtered results, typing guards, and wraparound.
- Chrome preview confirmed label activation, reload persistence, Escape, and wraparound from the first to the last result while 15 cards were mounted.
- The browser geometry checks used landscape, portrait, and square photos across 1,080- and 412-pixel viewports with 80%, 100%, and 125% CSS zoom. The stroke can round by part of a CSS pixel at fractional scales. At the narrowest effective width, the viewer may need scrolling to bring the image center into view.
- The marker centers hit native image elements and context-menu events were not canceled. Photo positions and sizes matched with the button on and off.
