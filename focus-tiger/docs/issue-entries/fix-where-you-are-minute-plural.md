---
ledger: 英文单复数文案 “1 minutes altogether” → “1 minute altogether”（Where you are 累计分钟）
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/where-you-are-minute-plural

状态：**跟进中**（未标已验；模拟浏览器测试 ≠ 账本人工验收已通过）。基线 `origin/develop` `87faf838`。未 push、未开 PR。

## 根因

- `src/core/growthJourneyDetail.js` 的 `growthJourneyLifetimeText()` 在累计不足 1 小时时一律取 `GROWTH_JOURNEY_LIFETIME_MINUTES`（`en.json` 为 `{minutes} minutes altogether`），没有为 `minutes === 1` 区分单数，所以累计 1 分钟显示成 `1 minutes altogether`。

## 改动

- `src/core/growthJourneyDetail.js`：不足 1 小时且 `mins === 1` 时改取新键 `GROWTH_JOURNEY_LIFETIME_MINUTES_ONE`，其余仍用 `GROWTH_JOURNEY_LIFETIME_MINUTES`；满 1 小时的 `{hours} h {minutes} min altogether` 不变。
- `src/locales/slices/fix-where-you-are-minute-plural.json`（新增）：按仓库「文案小片」规范（`src/locales/slices/readme.md`：新句子不改 `en.json` / `zh.json` / `ja.json`，`check-locale-slices` 会拒绝改总账）新增单数键：
  - en `{minutes} minute altogether`
  - zh `累计 {minutes} 分钟`
  - ja `あわせて {minutes} 分`
  - 因此 **没有改** `en.json`，三语键保持对齐。
- `src/locales/localeSliceModules.js`：该生成索引在本基线是入库文件，`locale:slices` 重新生成后纳入新片（只是按文件名顺序重排编号并插入新 import）。
- `src/core/growthJourneyDetail.test.js`：新增英文回归，覆盖 0 / 1 / 2 / 15 分钟（`0 minutes altogether`、`1 minute altogether`、`2 minutes altogether`、`15 minutes altogether`）、61 分钟小时行，以及 model 在 1 分钟时的 `lifetimeText`。
- 未碰任何 UI 面板文件与 `ISSUE_LEDGER.md`。未发现锁定口径 / visibility registry 冲突。

## 验证命令

| 命令 | 结果 |
|---|---|
| `node --test src/core/growthJourneyDetail.test.js` | 12/12 通过 |
| `node --test src/core/growthJourneyDetail.test.js src/locales/i18n.test.js src/locales/mergeLocaleSlices.test.js src/locales/jaCopyGuards.test.js` | 39/39 通过 |
| `node scripts/check-locale-slices.js` | OK — 98 片 |
| `npm run audit:entry-signal-lint` | OK |
| `npm run docs:check` | OK |
| `npm run build` | 成功 |

## 模拟鼠标点击测试（`http://127.0.0.1:5207/?product=1`，Playwright Chromium）

用 `addInitScript` 写入 `localStorage['focus-tiger.lotus-pond.v1'] = { lifetimeMinutes, scoreEligibleLifetimeMinutes }` 构造累计分钟。截图目录：`/workspace/verify-where-you-are-minute-plural/`。

| 截图 | 结果 |
|---|---|
| `1280-00min-card.png` | 1280×800 左栏 WHERE YOU ARE：`0 minutes altogether`。 |
| `1280-01min-card.png` / `1280-01min-home.png` | 1280×800：`1 minute altogether`，单数正确，文字清晰无截断。 |
| `1280-02min-card.png` | 1280×800：`2 minutes altogether`，复数保持。 |
| `1280-15min-card.png` / `1280-15min-home.png` | 1280×800：`15 minutes altogether`，复数保持。 |
| `375-01min-a-home.png` / `375-01min-b-where-scrolled.png` / `375-01min-c-left-column.png` | 375×812：首屏只见 Calm / TODAY；在顶部左栏区域向下滚动后露出 WHERE YOU ARE 卡片，但卡片只显示 `Come practice once today` 和一周圆点。累计分钟行 `[data-testid="growth-journey-detail-lifetime"]` 的 DOM 文本为 `1 minute altogether`，但它所在的 `.ft-home-v2-where-detail-scroll` 在 375 下高度为 0（`paintedInsideHost: false`），屏幕上看不到。点卡片标题、周点、底部成长条都没有展开出这一行。 |
| `375-15min-a-home.png` / `375-15min-b-where-scrolled.png` / `375-15min-c-left-column.png` | 375×812：同上，DOM 文本为 `15 minutes altogether`，屏幕上同样看不到。 |
| 日语 1280 对照 | 尝试打开时 `waitForSelector` 120s 超时（盒子并行负载高），按指示跳过；日语键为 `あわせて {minutes} 分`，没有单复数区别，单测已覆盖切片合并。 |

375×812 实测记录：1 分钟与 15 分钟两次 console error / pageerror 均为 0。

## 4 维度结论

1. **Bug**：本刀目标在 1280×800 已修复并亲眼核图：`1 minute altogether`；0 / 2 / 15 分钟仍为复数。375×812 下 DOM 文本同样正确（`1 minute altogether` / `15 minutes altogether`），但该行在 375 的 WHERE YOU ARE 卡片里不可见——详情滚动区高度为 0，属于既有的 375 布局问题，不在本刀范围（本刀不改 UI 面板文件），建议另开一刀跟进。
2. **体验**：宽屏文案语法正确，不再出现 `1 minutes`。375 用户目前在首页看不到累计分钟这一行，体验上是缺口，但不是本刀引入。
3. **UI 排版/样式**：1280 左栏排版正常，文案无截断重叠。375 顶部有 “Try touching or tapping Yin's head” 提示气泡压在 TODAY 卡片上沿、滚动后 “Yin's head” 气泡压在 WHERE YOU ARE 卡片上沿（既有，非本刀）。
4. **是否可接受**：就本刀范围（英文 1 分钟用单数）而言，**可以接受**；375 累计分钟行不可见需另行处理。模拟浏览器测试 ≠ 账本人工验收已通过，未标已验。
