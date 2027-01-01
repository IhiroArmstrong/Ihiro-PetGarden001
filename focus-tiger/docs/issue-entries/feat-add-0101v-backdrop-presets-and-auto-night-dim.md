# Add 0101V daytime Quiet Space backdrops and soft auto night dim

- Branch: `feat/add-0101v-backdrop-presets-and-auto-night-dim`
- Base: `origin/develop` `b71fb0780eaff664dea066c784444ba1b47e3a9c`
- Status: in progress. Not marked verified.

## What changed

Nine daytime 0101V images (1344×756, same as the tatami default) are stored as WebP in `focus-tiger/public/images/zen-backdrops/` and registered as selectable system presets `preset-4` … `preset-12`. `preset-tatami` stays the default and is unchanged, as are the Celadon / Tea / Misty presets and their dedicated night images.

| Preset | File | EN | JA | ZH |
| --- | --- | --- | --- | --- |
| preset-4 | backdrop-0101v-01.webp | Snowpeak Ledge | 雪嶺の石舞台 | 雪岭石台 |
| preset-5 | backdrop-0101v-02.webp | Woodland Cabin | 森の木の小屋 | 林间木屋 |
| preset-6 | backdrop-0101v-03.webp | Arched Garden Door | アーチの庭扉 | 拱门庭扉 |
| preset-7 | backdrop-0101v-04.webp | Sunlit Quiet Room | 陽だまりの静室 | 日光静室 |
| preset-8 | backdrop-0101v-05.webp | Shuttered Clay Room | 鎧戸の土の部屋 | 木窗陶土室 |
| preset-9 | backdrop-0101v-06.webp | Snow Valley Stone | 雪渓の平石 | 雪谷平石 |
| preset-10 | backdrop-0101v-07.webp | Hillside Arch Window | 丘を望むアーチ窓 | 拱窗远丘 |
| preset-11 | backdrop-0101v-08.webp | Forest Light Deck | 木漏れ日の森舞台 | 林间光台 |
| preset-12 | backdrop-0101v-09.webp | Closed Garden Door | 閉じた庭扉 | 合扉庭室 |

Labels live in the existing slice `zen-space-backdrop.json`. Frozen `en.json` / `ja.json` / `zh.json` are unchanged.

## Auto night dim

The 0101V presets have no dedicated `nightSrc`. `zenSpaceBackdropDayNight.js` now writes `data-auto-night-dim="evening"` or `"night"` on `#ft-zen-space-backdrop` when the selected mode is a system preset without a night image, Follow daylight is on, and the period is evening or night. `zen-space-backdrop.css` then applies a soft warm filter on the base image (evening: brightness 0.86, sepia 0.16, saturate 1.08; night: brightness 0.70, sepia 0.20, saturate 1.02), under the existing T125 daylight tone. The attribute is cleared otherwise.

Presets with a dedicated `nightSrc` (`preset-tatami`, `preset-1`, `preset-2`, `preset-3`) keep the night overlay and never get the dim attribute. Custom uploads and Follow daylight OFF are never dimmed, and the CSS also guards both cases.

## Picker grid

The picker thumbnail row was a single flex row of 4. With 13 system presets it is now a 4-column grid (4 + 4 + 4 + 1), keeping the previous thumbnail size. The more-menu list already scrolls vertically, so the extra rows stay reachable. Labels wrap inside their column.
