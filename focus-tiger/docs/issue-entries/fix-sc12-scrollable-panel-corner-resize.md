# fix/sc12-scrollable-panel-corner-resize (SC-12 P2 residue)

## Symptoms (Testie merged retest, Batch 49 + 50, 1440×900)

1. **Help Center**: bottom edge hover showed `ns-resize`, but the bottom-right corner showed `grab`; dragging the corner outward past the panel boundary and releasing closed the panel.
2. **Preferences drawer (`#ft-wide-more-menu`)**: bottom edge and bottom-left corner both showed `grab`, and dragging never changed its `400×828` size.

## Root causes (reproduced in Chromium 1440×900)

- **Corner zone too short vertically.** `detectResizeEdge` only looked at the `edgePx` (12px) bottom strip, while the corner width was `cornerPx` (18px). A pointer about 14px above the bottom and within 18px of a side therefore fell outside the resize zone and kept the glass-card `grab` cursor.
- **Rounded corners pass the pointer to the backdrop.** Help Center and the drawer have an 18px border radius, so the outermost 2–4px of the corner bounding box hit the backdrop behind the panel. The resize lookup started from `event.target`, which was the backdrop, so no panel was found.
- **Child cursor wins.** The resize cursor was written on the panel root only; children with their own cursor (Help Center topic buttons reach the bottom edge) kept `pointer`.
- **Right-docked Help Center cannot widen to the right.** Its right edge already sits on the 16px viewport margin, so an outward bottom-right drag was clamped to the current width. The glass-card drag-move also started on the same pointerdown and moved the whole panel.
- **Release outside closes the panel.** The Help Center backdrop closes on `click`; a resize that ends outside the panel produces a click on the backdrop.
- **Preferences drawer not recognised.** The drawer is `role="menu"` and is not in `TRACKED_PANEL_SELECTOR`, so `isResizableScrollablePanel` returned false and every edge drag became a glass-card move.

## Fix (`scrollablePanelResize.js`)

- Corners are an 18×18 square (`cornerPx` on both axes); the middle bottom strip stays 12px.
- Resize hit-testing falls back to scanning visible resizable panels by rectangle, so rounded-corner points over the backdrop still resolve to the panel (topmost by z-index).
- While a resize zone is hovered or dragged, `html[data-ft-resize-cursor]` forces the matching resize cursor on the whole document (`!important`), so children and backdrop never show `grab`.
- Listeners run in the capture phase on `window`; a resize pointerdown calls `stopImmediatePropagation`, so glass-card drag-move and the drawer outside-dismiss do not start.
- Resize now also starts when the edge is covered by a button or row.
- `#ft-wide-more-menu` is explicitly resizable (`EXTRA_RESIZABLE_PANEL_SELECTOR`); width writes set `max-width: none`.
- A right-docked panel whose right edge is already at the viewport margin grows leftward on an outward bottom-right drag.
- When a horizontal resize shifts `left`, `top` is pinned to the drag start before `transform: none`, so centred panels (translate -50%) no longer jump.
- After a resize that moved, the next click within 400ms is swallowed in the capture phase, so releasing outside does not dismiss the panel. Ordinary outside clicks afterwards still close it.

## Verification

- Unit: `scrollablePanelResize.test.js` adds corner-square detection, backdrop rounded-corner hover, child-button bottom hover, Help Center outward bottom-right drag + trailing outside click suppression, and Preferences drawer bottom / bottom-left resize from 400×828.
- Real Chromium 1440×900 `/?product=1`: see PR notes.
