---
ledger: 2026-12-16 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-17
---

# fix/5173-m35-music-master · M-35 背景音乐总开关（方案 A）

本支按 **Armstrong 2026-12-17 20:24 拍板 M-35 方案 A** 实现：将 `focus-tiger.ambient-pref.v1.enabled` 升级为「背景音乐总开关（默认关闭）」，撤销 2026-08-15（`fee4b9a7`）开坐强制自动播放；Focus / Breath / Ground·Recover / Sit with a question 严格尊重总开关 + 非 Off 曲目；并在 Sit with a question 坐中 `End early` 旁增加会话级 `♪` 临时开关（不改全局 `enabled`）。不改 ISSUE_LEDGER.md / TASKS.md / TEST_TRACKER / en·zh·ja.json。不能标已验，待 Armstrong 人工确认。

基线：`origin/develop` `277ba5b864f1d572c9303790f9fe8c09da6cf284`。

## 改动

| 项 | 文件 | 改动 |
|---|---|---|
| 总开关门控 | `src/audio/AmbientSoundscapeController.js` | `isStoredPrefEnabled` / `resolvePracticeAmbientTrackId`；`startSittingMusic` 与 `startPracticeAmbientEphemeral` 尊重持久化 `enabled` + 非 Off；撤销 Off→默认曲强制开坐即播；Guided 显式选乐仍可用 `force:true`。 |
| 四练习接线 | `src/main.js` | Focus 仍 `startSittingMusic`；Breath×2 / Recover / Sit-with-a-question 用 `startPracticeAmbientEphemeral`；CI 增加 `onSitStart` / `onSitEnd` / `onToggleSitMusic`。 |
| 坐中 ♪ | `src/ui/ContemplativeInquiryUI.js` | 坐中 `End early` 旁可见 `♪`（`aria-pressed` / on·off 样式）；只控本次，结束即停，不写 ambient-pref。 |
| Sound 文案 | `locales/slices/cold-start-sound-entry.json` + `locales/slices/fix-5173-m35-music-master.json` | Music 区块标题改为 Background music / 背景音乐（总开关）/ 背景音楽（マスター）；CI ♪ ARIA 文案在独立 slice。 |
| Guided 兼容 | `src/core/guidedMeditationAmbientSession.js` | 显式「要音乐」走 `startSittingMusic({ force: true })`，不逼用户先开总开关。 |

## 点击路径（`/?product=1`）

1. **Sound 面板总开关**：顶栏 / 菜单打开 **Sound** → Music 区块应显示「Background music / 背景音乐（总开关）」；默认安静。
2. **默认关**：不打开总开关，分别开始 Focus、Breath、Ground/Recover、Sit with a question → 均不应自动播背景音乐。
3. **总开关开 + 选曲**：在 Sound 打开音乐并选非 Off 曲 → 上述四种练习开始应自动播，结束应停。
4. **Sit with a question ♪**：Inspiration / Sit with a question → 进入坐中 → `End early` 旁有 `♪`；在总开关关闭时点 `♪` 可临时开/关本次音乐，结束后停，且 Sound 总开关仍保持关。

## 测试

- `node --test src/audio/m35-music-master.test.js`
- `node --test src/audio/AmbientSoundscapeController.test.js`
- `node --test src/audio/sittingAudioWiring.test.js`
- `node --test src/ui/ContemplativeInquiryUI.test.js`
- `node --test src/core/guidedMeditationAmbientSession.test.js`
- `npm run test:pr-smoke`（必绿）
- `npm run audit:entry-signal-lint` · `npm run docs:check` · `npm run build`
- 不跑全量 E2E。严禁文件未改。

## 本地门禁结果（提交前）

- 相关单测：`m35-music-master` + AmbientSoundscapeController + sittingAudioWiring + ContemplativeInquiryUI + guidedMeditationAmbientSession → **全绿**
- `npm run test:pr-smoke`（`FT_OPEN_SHELL_RELIABLE=1`）→ **通过**（wide-sign-in-pin 一次 flaky goto_timeout，retry 通过；与本改动无关）
- `npm run audit:entry-signal-lint` → **通过**（因 main.js 行号漂移刷新了 `entry-signal-native-title-baseline.json`）
- `npm run docs:check` → **通过**
- `npm run build` → **通过**
- 未跑全量 E2E。

## 模拟点击 4 维度结论（宽 1280×800 + 窄 375×812）

### 自动化检查（已通过）

- 相关单测：52 项（`m35-music-master` + AmbientSoundscapeController + sittingAudioWiring + ContemplativeInquiryUI + guidedMeditationAmbientSession）→ 全绿。
- `FT_OPEN_SHELL_RELIABLE=1 npm run test:pr-smoke` → 通过（24 passed，1 flaky `wide-sign-in-pin` 在 retry 通过，1 skipped）。
- `npm run audit:entry-signal-lint` → 通过。
- `npm run docs:check` → 通过。
- `npm run build` → 通过。
- `curl -sI http://127.0.0.1:5183/?product=1` → `HTTP/1.1 200 OK`。

### 模拟浏览器点击浏览与截图：已用 Playwright 无头浏览器执行

地址 `http://127.0.0.1:5184/?product=1`（小写 `product=1`，产品壳，无 Lab 调试面板）。宽屏 `1280×800` 与窄屏 `375×812`。7 张截图均已目视核对：

- `/workspace/retest-5173-m35-music-master/01-wide-sound-master-default-off.png`（1280×800，Sound 面板默认 Off）
- `/workspace/retest-5173-m35-music-master/02-wide-sound-master-on.png`（1280×800，选 Mer-Ka-Ba 后总开关开）
- `/workspace/retest-5173-m35-music-master/03-wide-sit-music-off.png`（1280×800，坐中 ♪ 关）
- `/workspace/retest-5173-m35-music-master/04-wide-sit-music-on.png`（1280×800，坐中 ♪ 开）
- `/workspace/retest-5173-m35-music-master/05-narrow-sound-master.png`（375×812，Sound 面板）
- `/workspace/retest-5173-m35-music-master/06a-narrow-sit-music-off.png`（375×812，坐中 ♪ 关）
- `/workspace/retest-5173-m35-music-master/06-narrow-sit-music-on.png`（375×812，坐中 ♪ 开）

核对结果：0 console error / 0 pageerror（仅有既有 `THREE.Clock` 弃用 warning）；坐中 `♪` 的 `aria-pressed` 由 `false` 翻到 `true`；点 `End early` 结束后 `focus-tiger.ambient-pref.v1` 仍为 `{"enabled":false,"trackId":"singing-bowl"}`。宽屏坐中 `End early` 与 `♪` 间距 8px。初轮宽屏坐中截图曾以 1440×900 拍摄；关态对比度调整后，已按 1280×800 重拍 `03` / `04`。

#### 4 维度结论

- ① 有无 Bug：无（Sound 面板默认 `Off` / `enabled: false`，切开/切关实时写入；`Sit with a question` 坐中 `♪` 可独立切换本次音乐，结束练习后全局 `ambient-pref.enabled` 始终保持 `false`；0 console error / 0 pageerror）。
- ② 体验问题：无（初轮截图发现 `♪` 关态在宽屏微光背景上偏淡，已将关态调为清晰柔白描边胶囊、开态为暖金底深字，一眼可辨；点击响应顺畅）。
- ③ 宽/窄屏 UI 排版样式：宽屏 `1280×800` 与窄屏 `375×812` 下 Sound 面板 `BACKGROUND MUSIC` 标题及轨道列表均无横向溢出，`Sit with a question` 坐中 `End early` 与 `♪` 并排居中、间距 8px、无遮挡无拥挤（注：窄屏顶栏品牌字被右侧按钮裁成 `Samat` 系既有问题，不在本单改动范围内）。
- ④ 目前效果是否可接受：**可接受**（注：`模拟测试不等于账本人工验收，待 Armstrong 人工确认`）。

> **模拟测试不等于账本人工验收，待 Armstrong 人工确认。** 本片状态保持 `跟进中`，未标已验。
