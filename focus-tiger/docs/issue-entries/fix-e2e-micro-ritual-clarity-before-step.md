---
ledger: "fix micro-ritual E2E clarity-before step"
kind: progress
status: 跟进中
updated: 2026-12-30
---

# micro-ritual E2E 对齐 #2899 的 clarity-before 阶段（2026-12-30，Asia/Shanghai）

分支 fix/e2e-micro-ritual-clarity-before-step，基线 origin/develop @ 67fdc231a2cbb3e584085e1be76f565dc7c6b745。未 push、未开 PR、未标已验。

## 问题

Batch 37 的 #2945 中，非必需检查 visibility e2e (micro-ritual) 失败。#2899（d218a720e）在 MicroRitualUI.startBreath 中加入了 clarity-before 前置提问，而 e2e/micro-ritual.spec.js 在点击时长 chip 后立即断言进入 breath。呼吸结束后，同一改动还会停留在 clarity-after 结束视图，因此面板不会立即自动隐藏。

## 改动

- 四处选择时长的位置统一检查 clarity-before：面板、提问、输入框、Skip 和 Continue 可见，呼吸尚未开始；离开提问后仍断言进入 breath。
- 主流程填写内容并点击 Continue；其余路径点击 Skip。
- 主流程检查呼吸结束后进入 clarity-after。Reflection 面板会覆盖结束视图，因此在原有 Reflection 关闭流程之后跳过事后提问并关闭呼吸面板，并在该处保留原来的 #micro-ritual 隐藏断言（timeout 12 秒）。已有断言均未删除或放宽，未新增 skip。

## 验证

- npm run test:e2e:changed -- e2e/micro-ritual.spec.js --project=chromium：6 通过，5 条原有窄屏用例跳过。
- 相关单测（MicroRitual、microRitualBreathPickerClearance、t146K2ClarityMomentsWiring、BeforeAfterReflectionPromptUI、clarityMomentsStore）：Node 24.24.0 与 Node 20.20.2 均为 45 通过。

仅修改 E2E 测试与本记录，未改产品代码。合入后仍需反向核对，未进行人工验收。
