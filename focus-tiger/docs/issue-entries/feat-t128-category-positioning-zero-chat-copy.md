---
ledger: T128 新品类定位与 Zero-Chat Co-Sitting 文案升级
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/t128-category-positioning-zero-chat-copy

分支 `feat/t128-category-positioning-zero-chat-copy`，基线 `origin/develop` @ `22ebfd5dd`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR。未标已验。

## 口径来源

Armstrong 2026-12-28 拍板锁定的新品类定位口径，并与 `focus-tiger/docs/audit/samatia-category-positioning-and-manifesto-2026-12-27.md` 合拢。

## 本支改动

- `marketing-site/index.html`：Hero 品牌副句之后，把原 `hero-mac-value` 一行换成锁定主钩子 `The first local AI companion that knows how to stay silent with you.`，并新增副标 `A quiet room inside your Mac. 100% offline neural voice & local AI — zero cloud chatter, zero streak guilt.`。在 Why Samatia 与 orientations 之间新增 `zero-chat-co-sitting` 区块，正文逐字为 `No avatars. No chat boxes. No cameras. Just 1–3 quiet lights focusing beside you, and a silent bow before you leave.`
- `marketing-site/ja.html`：同样位置新增锁定日文主钩子 `沈黙をともにできる、Mac のためのローカル AI コンパニオン。` 与副标 `クラウドに頼らず、記録で急かさない。Mac の中に開く、もうひとつの静かな部屋。`，并新增 `Focus Circle · 無言の同席` 区块，正文逐字为 `無言の同席——アイコンも、チャットも、カメラもない。同じ時刻に静かに集中する 1〜3 つの灯りと、離れる前の無言の一礼だけ。`
- 新区块复用既有 `why-samatia` / `why-samatia-heading` / `why-samatia-lead` 样式，不改 `styles.css`，七张支柱卡数量不变。
- 新增 `marketing-site/category-positioning-zero-chat.test.js`：锁定上述逐字文案与位置、七张支柱卡、`$99.99 Sanctuary Lifetime`、Founder's Note 署名、3 条环境音试听，并检查新增英文文案无宗教词、全页未把 Local AI 写成关掉。
- 品牌宣言 `What Makes Us Human Is Still Within Us.` 与 `A quiet tiger. A few minutes. Back to yourself.` 原样保留。

## 未完成：Why Samatia deck 切片

`focus-tiger/src/locales/slices/why-samatia-deck.json` 的正文被云端冻结表 `focus-tiger/cloud/src/lib/tasteUiCopySlicesFreeze.ts` 逐键镜像，`remoteLayerFreezeParity.test.ts` 要求两边 1:1 一致（PR smoke 会跑 cloud 单测）。本刀边界禁止改 `focus-tiger/cloud/`，因此试改 deck 后该测试失败，已把 deck 还原到基线，未提交 deck 改动。要同步三语 deck，需要同时更新云端冻结表，待 Grokie / Armstrong 决定是否放行。
