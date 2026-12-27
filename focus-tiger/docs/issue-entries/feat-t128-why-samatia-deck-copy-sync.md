---
ledger: T128 新品类定位与 Zero-Chat Co-Sitting 文案升级
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/t128-why-samatia-deck-copy-sync

分支 `feat/t128-why-samatia-deck-copy-sync`，基线 `origin/develop` @ `22ebfd5dd`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未部署 Cloudflare。未标已验。

## 背景

官网包 `feat/t128-category-positioning-zero-chat-copy` 已把 Armstrong 2026-12-28 拍板的新品类主钩子与 Zero-Chat Co-Sitting 口径写进 `marketing-site/`，但当时边界不允许改 `focus-tiger/cloud/`，应用内 Why Samatia deck 切片与云端冻结表未能同步。本刀是 Grokie 放行的独立补齐小包，只同步 deck 与冻结表，不碰 `marketing-site/*`。

## 本支改动

- `focus-tiger/src/locales/slices/why-samatia-deck.json`
  - P1（首张定位卡）标题 / 正文换成锁定主钩子与副标：
    - EN：`The first local AI companion that knows how to stay silent with you.` / `A quiet room inside your Mac. 100% offline neural voice & local AI — zero cloud chatter, zero streak guilt.`
    - JA：`沈黙をともにできる、Mac のためのローカル AI コンパニオン。` / `クラウドに頼らず、記録で急かさない。Mac の中に開く、もうひとつの静かな部屋。`
    - ZH：`第一个懂得陪你沉默、需要时才轻声回应的本地 AI 伙伴。` / `Mac 里的一间安静房间。100% 离线神经语音与本地 AI——没有云端喧谈，没有断签愧疚。`
  - P5 正文保留原「没有连胜可断」句，末尾追加 Zero-Chat Co-Sitting 口径：
    - EN：`Focus Circle · Zero-Chat Co-Sitting: No avatars. No chat boxes. No cameras. Just 1–3 quiet lights focusing beside you, and a silent bow before you leave.`
    - JA：`Focus Circle · 無言の同席——アイコンも、チャットも、カメラもない。同じ時刻に静かに集中する 1〜3 つの灯りと、離れる前の無言の一礼だけ。`
    - ZH：`Focus Circle · 无言同席：没有头像，没有聊天框，没有摄像头。只有 1–3 盏在你身旁一同专注的微光，以及离开前无声的一礼。`
  - 不新增键、不改页数、不改 CTA 与 P5 开始选项。
- `focus-tiger/cloud/src/lib/tasteUiCopySlicesFreeze.ts`：`why-samatia-deck` 三语上述 9 个值逐键镜像一致。
- 新增 `focus-tiger/src/locales/whySamatiaDeckT128CopySync.test.js`：锁定三语 P1 口径、P5 保留原句并含同席句、长度 ≤ 600、冻结表镜像、英文无宗教词、三语未把 Local AI 写成关掉。

## 护栏

- Local AI 自动生成回复是核心亮点，文案写「懂得陪你沉默、需要时才轻声回应」，没有写成关掉 AI。
- 英文新增文案无宗教词。
- 未触碰 `marketing-site/*`、基础 locale JSON、`localeSliceModules.js`、`ISSUE_LEDGER.md`。
