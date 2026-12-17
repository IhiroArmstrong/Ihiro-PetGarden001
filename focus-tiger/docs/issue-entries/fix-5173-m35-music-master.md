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

### 模拟浏览器点击浏览与截图：**未执行（受限）**

本机桌面浏览器因安全策略禁止访问 `127.0.0.1`/`localhost`（`net::ERR_CONNECTION_REFUSED`），故无法在本机完成 `1280×800` 与 `375×812` 的模拟鼠标点击浏览与截图。没有截图，也没有视觉结论。

| 项 | bug | 体验问题 | UI 排版/样式（宽/窄屏） | 目前是否可接受 |
|---|---|---|---|---|
| Sound 总开关文案 | 待在 Armstrong 本机或非 localhost 预览地址实测确认 | 待在 Armstrong 本机或非 localhost 预览地址实测确认 | 待在 Armstrong 本机或非 localhost 预览地址实测确认 | 待在 Armstrong 本机或非 localhost 预览地址实测确认 |
| 默认关四练习不自动播 | 待在 Armstrong 本机或非 localhost 预览地址实测确认 | 待在 Armstrong 本机或非 localhost 预览地址实测确认 | 待在 Armstrong 本机或非 localhost 预览地址实测确认 | 待在 Armstrong 本机或非 localhost 预览地址实测确认 |
| 总开关开四练习自动播/停 | 待在 Armstrong 本机或非 localhost 预览地址实测确认 | 待在 Armstrong 本机或非 localhost 预览地址实测确认 | 待在 Armstrong 本机或非 localhost 预览地址实测确认 | 待在 Armstrong 本机或非 localhost 预览地址实测确认 |
| Sit with a question 坐中 ♪ | 待在 Armstrong 本机或非 localhost 预览地址实测确认 | 待在 Armstrong 本机或非 localhost 预览地址实测确认 | 待在 Armstrong 本机或非 localhost 预览地址实测确认 | 待在 Armstrong 本机或非 localhost 预览地址实测确认 |

> **模拟测试不等于账本人工验收，待 Armstrong 人工确认。** 本片状态保持 `跟进中`，未标已验。
