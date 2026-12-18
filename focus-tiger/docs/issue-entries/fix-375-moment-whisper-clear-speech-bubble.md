---
ledger: 375×812 点击 Sit with Yin 后 Moment Whisper「A soft arriving.」胶囊压住 Yin 欢迎语气泡正文
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-moment-whisper-clear-speech-bubble

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `87faf838`。一 PR 一事：只改 `src/ui/MomentWhisperUI.js` 的定位，新增单测与本旁路；未动 `FlowerBlowWelcomeBubbleUI.js`、`MindfulAcknowledgeToast.js`、`homeLayoutV2.js`、`homeLayoutV2DesignFreezeSkeleton.js`、`OnboardingHintsUI.js`、`NarrowIdleShell.js`、`ISSUE_LEDGER.md`。

## 根因

- `MomentWhisperUI` 两种显示路径都把胶囊 `top` 设为 `homeClearanceTopCss()`：窄屏 ≈66px（顶栏 48 + 间距），宽屏 ≈12px。
- 冷启动 Yin 欢迎语气泡 `#flower-blow-welcome-bubble` 在 home v2 下同样落在顶栏下方（375 约 top 66，1280 约 top 56），高度约 120–145px。
- 欢迎语气泡仍可见时点击 `Sit with Yin` 进入 Arrival，约 500ms 后弹出 `MOMENT_WHISPER_ARRIVE`「A soft arriving.」。两者同为居中、同 z 层（`Z.OVERLAY_DIM`），胶囊正好压在气泡第一、二行文字上（参考 `/workspace/sweep-wave7-active-sit-and-home/375-f2d-sit-with-yin-clean.png`）。
- 1280×800 基线下胶囊在顶栏内（top≈12），若欢迎语气泡可见，胶囊下移到顶栏下方后同样会与气泡重叠。

## 改动

- `src/ui/MomentWhisperUI.js`：
  - 新增纯函数 `resolveMomentWhisperTop()`：① 顶栏存在时 `top >= 顶栏底 + 8px`，胶囊不压进 48px 顶栏；② 欢迎语气泡可见且与胶囊在水平、垂直方向都相交（含气泡下方 6px 尖角）时，把胶囊移到「气泡底 + 尖角 + 8px」之下。
  - 显示后记录基础 `top`，按实时 `getBoundingClientRect()` 计算并写入 px；用 `MutationObserver`（body 子树 childList）与 `resize` 监听，气泡出现 / 消失或视口变化时重新计算；气泡消失后恢复基础位置（仍保证不压进顶栏）。`hide()` 时断开监听。
  - 胶囊增加 `data-below-welcome-bubble="1"` 标记便于观测。z-index 仍为 `Z.OVERLAY_DIM`，未新增字面量。
- `src/ui/MomentWhisperUI.welcomeBubbleClearance.test.js`（新增）：8 条用例，覆盖 375 重叠下移、375 无气泡保持基础位置、1280 顶栏避让、1280 下移后与气泡重叠再下移、水平不相交 / 气泡在上方时不处理、无顶栏无气泡不变。

## 验证命令

| 命令 | 结果 |
|---|---|
| `node --test src/ui/MomentWhisperUI.welcomeBubbleClearance.test.js` | 8/8 通过 |
| `npm run check:z-index` | OK |
| `npm run check:z-index-literals` | OK |
| `npm run check:z-index-tokens` | OK |
| `npm run audit:entry-signal-lint` | OK |
| `npm run docs:check` | OK |
| `npm run build` | 成功 |

## 模拟鼠标点击测试（`http://127.0.0.1:5197/?product=1`，Playwright Chromium，vite dev）

截图目录：`/workspace/verify-375-moment-whisper-clear-speech-bubble/`

测试说明：无头 swiftshader 下 CSS 过渡停在起始帧，测试页注入 `transition-duration: 0s` 以呈现稳定态；为避免 3.5s 胶囊与 3s 气泡在约 15–30s 的截图过程中消失，测试页把 ≥3s 的 `setTimeout` 延长。两者均为测试手段，不改产品代码。

| 截图 | 结果 |
|---|---|
| `375-sit-with-yin-whisper.png` | 375×812：欢迎语气泡可见时点 `Sit with Yin`。气泡 66–212，胶囊「A soft arriving.」226–261.7，含尖角无交集；胶囊中心命中自身；顶栏底 48。气泡四行文字完整可读。 |
| `1280-sit-with-yin-whisper.png` | 1280×800：气泡 56–178.8，胶囊 192.8–228.5，无交集；胶囊位于 Yin 额头处、在顶栏下方。 |
| `375-sit-with-yin-whisper-nobubble.png` | 375×812 欢迎语气泡已消失后再点 `Sit with Yin`：直接进入 Focusing，胶囊为 focus「Sitting quietly together.」，opacity 0（被横屏提示卡位置覆盖，既有行为），top 仍为基础 66。 |

console error / pageerror：0。

## 4 维度结论

1. **Bug**：本刀目标已修复。375×812 与 1280×800 下欢迎语气泡可见时点击 `Sit with Yin`，「A soft arriving.」胶囊移到气泡下方，不再压住气泡文字，也未压进 48px 顶栏。未发现本刀引入的新 bug。
2. **体验**：气泡文字完整可读，胶囊仍在上方区域、约 3.5s 后自动消失；气泡消失后胶囊回到原位。可接受。
3. **UI 排版/样式**：375 下胶囊落在「TODAY / 0 min」卡片右侧空白处，与卡片不冲突；1280 下胶囊落在 Yin 额头位置，略显突兀但清晰可读。375 既有的「A wider view」横屏提示卡、底部说明文字不属于本刀。
4. **是否可接受**：就本刀范围（胶囊不压欢迎语气泡、不压顶栏）而言，**可以接受**。模拟测试不等于账本人工验收已通过，未标已验。

