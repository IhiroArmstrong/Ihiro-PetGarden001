# Default tatami day/night Quiet Space backdrops

- Branch: `feat/default-tatami-day-night-backdrops`
- Base: `origin/develop` `7ef965a8fcf31c46ed0ff192f34d655ffd30d7df`

## What changed

The empty tatami-room images supplied for the default Quiet Space are stored as WebP next to the existing room presets:

- `focus-tiger/public/images/zen-backdrops/tatami-room.webp` (day, 1344×756)
- `focus-tiger/public/images/zen-backdrops/tatami-room-night.webp` (night, 1344×756)

New selection mode `preset-tatami` is the system default. With Follow daylight on (the default), morning/midday show the daytime tatami room and evening/night crossfade to the nighttime tatami room. The earlier Celadon / Tea / Misty presets stay in the picker, and Restore default returns to the tatami room.

Picker label lives in the existing slice `zen-space-backdrop.json` (EN Tatami Room / ZH 和室榻榻米 / JA 畳の和室). Frozen `en.json` / `ja.json` / `zh.json` and `localeSliceModules.js` are unchanged.

## Grounding

At 1440×900 and 1280×800 the viewport is 16:10 and the backdrop is 16:9, so `object-fit: cover` scales to the viewport height and shows the full image height. `object-position` Y therefore does not shift the floor on those desktop sizes.

The grounding references composite Yin on that same uncropped room, with the zabuton contact near 85.7% of the image height. The home sprite stage ends higher (cushion bottom near 75% of a 1440×900 viewport) because the lower band holds the home caption and primary button. Enlarging and shifting the backdrop upward would crop the ceiling that the references keep, and moving Yin down would collide with that caption.

Idle 1440×900 captures show the zabuton resting on the tatami with its contact shadow on the mat. The tatami mode sets `object-position: 50% 100%` so a viewport wider than 16:9, where cover crops vertically, keeps the floor edge. Other presets keep `50% 62%`.

## Status

Implemented for review. Not marked verified.
