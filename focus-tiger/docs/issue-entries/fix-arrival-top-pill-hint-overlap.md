---
ledger: 'Arrival 觉察步骤顶部「Don't show again」与「Arrived, without hurry.」重叠'
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/arrival-top-pill-hint-overlap

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `beb3313ae45aabbf5a8da9f70ecd5aeb6e5fdae8`。未 push、未开 PR。

## 根因（1440×900 `/?product=1`）

- 「Arrived, without hurry.」是 `#moment-whisper` 到场胶囊（`MomentWhisperUI.js`）。欢迎语气泡不在时，胶囊落在顶栏下方 `top ≈ 56`。
- 「Don't show again」是冷启动分步提示条 `.ft-cold-start-stepped-hint` 里的 `.ft-cssh-mute`。提示条在 Arrival 觉察步骤位于视口顶部 `[510, 8, 930, 89]`。
- 胶囊与提示条在同一顶部区域相交。胶囊 `z-index` 更高，盖住提示正文，左侧露出的「Don't show again」压在胶囊左缘上。
- 另：`#ui-overlay` 为 `pointer-events: none`，提示条没有重新打开命中；且 Arrival 觉察步骤把提示条上的 pointerdown 当成外侧点击，会先关掉 Arrival，导致「Don't show again」点不到。

## 改动

| 文件 | 改动 |
|---|---|
| `src/ui/MomentWhisperUI.js` | 放置时只读提示条矩形。胶囊与提示条相交时，把胶囊移到提示条底边下方 8px。不改提示条本身，不新增 fixed 定位。 |
| `src/ui/ArrivalPracticeUI.js` | Arrival 打开期间给提示条及其按钮 `pointer-events: auto`；提示条上的 pointerdown 不触发外侧取消。 |
| `src/ui/MomentWhisperUI.steppedHintClearance.test.js` | 锁定下移间距，以及 Arrival 的可点击契约。 |
| `docs/issue-entries/fix-arrival-top-pill-hint-overlap.md` | 本记单。 |

未改 `ColdStartSteppedHintStrip.js`、`OnboardingHintsUI.js`、`ConfideToYinUI.js`、`ColdStartOpeningStageUI.js`、`Z_INDEX.md`、`index.html`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。

## 验证

- 1440×900 觉察步骤（欢迎气泡不在、胶囊回到顶部的重叠条件）：提示条 `[510, 8, 930, 89.1]`，胶囊 `[660.6, 97.1, 779.4, 132.8]`，间距 8px，与提示条及「Don't show again」重叠面积均为 0。
- 「Don't show again」真实鼠标点击后提示条消失，Arrival 仍停在觉察步骤。胶囊本身可点。
- 截图：`/workspace/review-shots/2026-12-26-arrival-overlap-fix/after-1440x900.png`。

## 未做

- 未标已验、未 push、未开 PR。
