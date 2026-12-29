---
ledger: T155-K2e Reflection Collection 只读收藏面板（纯新增，不挂载）
kind: progress
status: 待合入
updated: 2026-12-29
---

# T155-K2e Reflection Collection 只读收藏面板（2026-12-29，Asia/Shanghai）

分支 `feat/t155-k2e-reflection-collection-panel`，基线 `origin/develop` @ `26e2d94e8`。纯新增文件，未挂到 Confide、Where you are 或菜单。不改 `ISSUE_LEDGER.md`。未标已验，待 Armstrong 验收。

## 新增文件

| 文件 | 说明 |
|---|---|
| `focus-tiger/src/ui/ReflectionCollectionPanelUI.js` | 只读收藏面板：浮层 `open()` 与嵌入 `mountEmbedded()`，数据来自注入的读取函数或带 `read()` 的对象 |
| `focus-tiger/src/ui/ReflectionCollectionPanelUI.test.js` | 准入过滤、危机 fail-closed、空状态、textContent、删除回调、Esc、样式与切片单测 |
| `focus-tiger/src/locales/slices/reflection-collection-panel.json` | EN（非宗教）/ JA / ZH，键名统一 `REFLECTION_COLLECTION_PANEL_*` |
| `focus-tiger/docs/issue-entries/feat-t155-k2e-reflection-collection-panel.md` | 本记录 |

## 展示规则

- 片刻：只有用户主动保存或确认的才展示（`userSaved === true` 或 `userConfirmed === true`）。任何矛盾标记（`userSaved` / `userConfirmed` / `confirmed` 为 false，或 `status` 不是 `saved` / `confirmed`）一律排除。没有保存/确认标记的条目也不展示。
- 模式观察（`kind: 'observation'` 或 `origin: 'reflection_companion_pattern'`）：只有开启了模式觉察（`optInEnabled === true`）且用户已确认的才展示。
- 已删除、已拒绝、已略过、待确认（`deleted` / `declined` / `rejected` / `skipped`，或对应 status，含 `pending`）不展示。
- 危机：复用 `isInnerMirrorCrisis` 与 `isInnerMirrorCrisisRoute`，不另建词表。危机标记、危机路由，以及正文、附带原文、证据文字命中危机时排除；校验抛错或返回非布尔值也排除。
- 读取函数缺失、抛错、返回损坏数据（非数组/对象、JSON 解析失败、`moments` 非数组）时显示温和空状态，不编造内容。
- 按保存时间倒序；没有可读时间的条目排在有时间的条目之后，保持原顺序。
- 动态文字只用 `textContent`。

## 隐私与删除

- 面板私密，没有分享、复制链接或下载按钮。
- 可关闭：关闭按钮、底部「关闭」、点遮罩、Esc（接入 `overlayEscapeStack`）。层级 `Z.SUPPORT_MODAL`，遮罩 `position: absolute; inset: 0`，打开状态 getter 为 `isShowing`。
- 删除只在调用方传入 `onDelete(id, entry)` 时出现，由调用方负责实际删除。调用方返回 `false` 或抛错时，条目保留并显示温和提示。组件自身不读写存储，不登记任何存储键。
- 不 import 待推的 `reflectionCompanionPersistentAdapter.js` 与 `reflectionLookbackBridge.js`。

## 文案命名

- 中文标题定为「反思片刻收藏」。依据：已合入的 `reflection-moments-ui.json` 与 `reflection-companion.json` 中文都把 Reflection Moment 称为「反思片刻」（如「你的反思片刻」「要把这一刻存为一个反思片刻吗？」）。
- 未用「同行珍藏」：该词在现有文案里是 Keepsake（徽章、瓷器、打赏纪念等收藏品）的统一译名，用在反思收藏上会和那一类混淆。
- 英文标题「Reflection Collection」，日文「振り返りのひとときのコレクション」，与日文既有「振り返りのひととき」一致。

## 样式

暖宣纸毛玻璃 `rgba(255, 252, 245, 0.62)`。按钮复用 `buttonStyles.js`：主按钮暖赭金渐变、文字 `#fffaf2`；次按钮暖米毛玻璃。`#2c1f14` 只作为共享次按钮的文字色出现，不作按钮底色。

## 日文换行修正

- 仓库已有做法是日文使用 `word-break: auto-phrase`，但仅移除 `overflow-wrap: anywhere` 后，较窄宽度仍会出现词中断行。
- 日文标题、说明、条目、空状态、删除失败提示和结尾文字按词或短语生成 span，每个 span 仍用 `textContent` 写入。普通短语整体换行；只有单个短语超过整行宽度时才允许在其内部换行。保留原文换行。
- 英文和中文仍直接使用 `textContent`，条目原有换行规则不变；其余文字在超长单词或链接超出宽度时换行，避免溢出或裁切。
- 文案切片未改。面板仍未挂载。未标已验。

## 后续接线（不在本刀）

由后续刀把面板挂到入口，并把 `readMoments` 接到持久适配器的 `read()`，把 `onDelete` 接到实际删除。
