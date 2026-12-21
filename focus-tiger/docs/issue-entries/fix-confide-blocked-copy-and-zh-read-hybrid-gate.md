---
ledger: Confide 拦截 toast 残留旧文案 + Read Hybrid 分类缺 zh 语言门禁
kind: progress
status: 已实现待合并（未标已验）
updated: 2026-12-21
---

# fix/confide-blocked-copy-and-zh-read-hybrid-gate

- **分支**：`fix/confide-blocked-copy-and-zh-read-hybrid-gate`（基线 `origin/develop` `16e75567f`）
- **交付**：零冲突 bundle，未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 `ISSUE_LEDGER.md` / `TEST_TRACKER.md` 已有行。

## 改动

1. **entitlement 拦截 toast 文案**：`src/core/confide/confideOpenBlockedFeedback.js` 的 `ENTITLEMENT_BLOCKED_COPY`（沉思问询支援桥 / Why Samatia 卡在倾诉面板打不开时弹出，不含危机热线）三语仍是旧口径「not open in this release / 本版本尚未对客人开放 / この版ではゲストに開いていません」，改为现行口径「桌面端付费包含 / 网页版不开放」：
   - en: `Confide is included with paid access in the desktop app and is not open in the web version. …`
   - zh: `向阿寅倾诉在桌面端随付费包含，网页版不开放。…`
   - ja: `コンファイドはデスクトップアプリの有料プランに含まれ、ウェブ版では開いていません。…`
   - 后半句（仍可练习 / 帮助中心 / 联系信任的人）不变；`safety` 分支（T92 求助句）不变。
   - `confideOpenBlockedFeedback.test.js` 同步断言新口径并断言旧口径不再出现，新增 ja 用例。
2. **Read Hybrid 分类 zh 语言门禁**（对齐 `outputGate.js` 的 `COVERED_USER_LOCALES = ['en', 'ja']`）：
   - `src/core/confide/confideReadHybrid.js`：`mayUseConfideReadHybrid` 新增可选 `locale`；传入且不在 en/ja 时返回 false。不传时保持旧行为，既有调用方与单测不受影响。
   - `src/ui/ConfideToYinUI.js`：调用 `mayUseConfideReadHybrid` 时传入当前 UI `locale`；`classifyReadTool` 请求体带上 `locale`。
   - `desktop/companion/l1Runtime.js`：`classifyReadTool` 在任何就绪 / 模型工作之前，若 payload 带了非 en/ja 的 `locale`，直接返回 `{ ok: false, reason: 'uncovered_language' }`（渲染层按既有逻辑回落固定路由）；不带 locale 的旧 payload 行为不变。
   - 单测：`confideReadHybrid.test.js` 新增 zh 跳过 / en、ja 放行 / 不传 locale 旧行为；新增 `desktop/companion/l1RuntimeClassifyReadToolLocaleGate.test.js`。

## 待确认

- 「桌面端付费包含」按派单口径写入。代码上桌面端倾诉面板本身对免费用户也可打开（付费门槛在 Local AI 生成），且桌面端忙碌时也可能弹此 toast；文案是否需要区分这两种情况，待 Armstrong 拍板。

## 检查

定向单测：`confideOpenBlockedFeedback` · `confideOpenBlockedToast` · `confideReadHybrid` · `thoughtDropLocalAiPaidGate` · `ConfideToYinUI.localAiPaidGate` · `desktopCompanionL2Route` · `companionMainEntitlementGate` · `l1RuntimeClassifyReadToolLocaleGate`。
