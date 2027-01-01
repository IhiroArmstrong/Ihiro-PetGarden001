# Yin cushion grounding, contact shadow, and floor calibration

- Branch: `feat/yin-cushion-grounding-shadow-and-floor-calibration`
- Base: `origin/develop` `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`

## What changed

Yin and the zabuton sat high in the desktop home scene, so the cushion read as floating above the floor. Three layers address that on the desktop home layout only (`body.ft-home-layout-v2.ft-home-v2-desktop`). Phone and tablet stage placement is unchanged. `yinZenRoomLighting.js` is unchanged.

### Layer 1 — baseline and contact shadow

Desktop home `#sprite-stage` moves down by `--ft-yin-ground-baseline-y` (40px) plus the active backdrop offset `--ft-yin-ground-offset-y`. At 1440×900 the tatami stage bottom moves from about 675 to 719, leaving about 23px above Take a Moment (top 742). The greeting area and the bottom milestone strip stay visible.

A dual-layer elliptical shadow is drawn on `#sprite-stage::before`, behind the sprite frames: a tighter inner contact ellipse and a wider outer ground ellipse. Morning/midday stays warm and lighter. Evening and night use deeper, softer colors via `data-yin-zen-period`. The shadow hides when the stage is hidden or the overlay opacity is 0. Reduced motion turns off its transition. No z-index was added on sprite images or lighting layers.

### Layer 2 — 13 preset offsets

Each system preset has `groundOffsetY`, applied through `resolveYinGroundOffsetY` and written to `--ft-yin-ground-offset-y`. Positive lowers the cushion.

| Preset | Offset (px) | Baseline + offset | 1440×900 observation |
| --- | ---: | ---: | --- |
| preset-tatami | +4 | 44 | Cushion rests on tatami; gap above Take a Moment remains. Day shadow warmer, night shadow deeper. |
| preset-1 | 0 | 40 | Offset 0. The settled home frame was interrupted by the opening animation, so this row is the calibrated value rather than a settled screenshot. |
| preset-2 | -6 | 34 | Cushion on the wood floor, clear gap above Take a Moment. |
| preset-3 | -4 | 36 | Cushion on the pale floor, clear gap above Take a Moment. |
| preset-4 | +2 | 42 | Cushion on the stone platform, clear gap above Take a Moment. |
| preset-5 | 0 | 40 | Cushion on the wood floor, clear gap above Take a Moment. |
| preset-6 | -6 | 34 | Cushion on the stone floor, clear gap above Take a Moment. |
| preset-7 | 0 | 40 | Cushion on the wood floor, clear gap above Take a Moment. |
| preset-8 | -4 | 36 | Cushion on the tiled floor, clear gap above Take a Moment. |
| preset-9 | -8 | 32 | Cushion on the stone slab, clear gap above Take a Moment. |
| preset-10 | 0 | 40 | Cushion on the wood floor, clear gap above Take a Moment. |
| preset-11 | +2 | 42 | Cushion on the deck; Take a Moment overlaps the deck's front lip, not the cushion. |
| preset-12 | -4 | 36 | Cushion on the stone floor, clear gap above Take a Moment. |

Backdrop images are 16:9. At 1440×900 the viewport is 16:10, so `object-fit: cover` already shows the full image height and vertical `object-position` does not move the floor. Grounding moves Yin, not the backdrop.

### Layer 3 — custom backdrop fine tune

Custom mode defaults to offset 0 (the lowered baseline plus the contact shadow). The Quiet Space picker shows Ground height and Reset only when the rendered mode is `custom`. Range is -40px to +8px. +8 keeps the stage bottom near 723, still above Take a Moment at 742; the previous +20 maximum brought the stage bottom to 735. The value is stored as `customGroundOffsetY` inside `focus-tiger.zen-space-backdrop.v1`, which is already on the reset whitelist, and is kept when the selection is rewritten. Reset writes 0.

Copy is in `focus-tiger/src/locales/slices/zen-space-backdrop.json`:

- EN: Ground height / Reset
- JA: 床との高さの微調整 / リセット
- ZH: 画面落地高度微调 / 重置

## Status

Implemented for review. Not marked verified.
