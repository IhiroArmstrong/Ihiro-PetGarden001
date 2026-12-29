---
ledger: "T153-K2e Quiet Wisdom 收藏接入作品集与查看入口"
kind: progress
status: 跟进中
updated: 2026-12-29
---

# T153-K2e Quiet Wisdom 收藏接入作品集与查看入口（2026-12-29，Asia/Shanghai）

分支 feat/t153-k2e-quiet-wisdom-collection-and-portfolio-wiring，基线 origin/develop @ 5882ab184a2f82add103419f0c0fdedd531f1df6。未 push、未开 PR、未标已验。

## 原始需求

将已合入的 #2905 Quiet Wisdom 作品集数据源与 #2906 QuietWisdomCollectionPanelUI 一次接线挂载：接入 T147 作品集汇总层，并把收藏面板挂到 Quiet Wisdom / 作品集查看入口。

## 改动

- 新增 src/core/quietWisdomCards/quietWisdomCollectionSession.js，为卡片弹窗、收藏面板和作品集提供同一份私密收藏，支持调用方注入收藏库。
- T147 聚合层默认只读读取用户确认保存的 Quiet Wisdom 卡片，仅复制白名单字段。未确认、草稿和危机内容均排除；无数据、损坏或读取失败时返回空列表，显示原有的温和空状态。保留原有 readQuietWisdomCards 覆盖钩子。
- GrowthPortfolioPreviewUI 增加「查看已保存的卡片」和「写一张宁静感悟卡片」，挂载 QuietWisdomCollectionPanelUI。查看、删除后刷新作品集，关闭收藏后回到作品集。
- QuietWisdomCardModalUI 默认把用户点击保存的卡片写入同一收藏，并提供查看收藏的入口。调用方仍可传入自己的 onSaveToCollection。
- 新增独立 EN/JA/ZH 切片 quiet-wisdom-collection-entry.json。新增按钮使用 buttonStyles.js。
- 新增 src/ui/quietWisdomCollectionEntry.test.js，并同步更新旧测试。Node v24.24.0 与 v20.20.2 定向单测均为 107/107。

## 剩余事项

#2905 尚未登记持久化存储键，因此默认收藏只保存在当前会话内存中，退出或重新加载后会清除；收藏面板已向用户说明这一点。后续登记存储键后可注入持久化收藏库。

GrowthPortfolioPreviewUI 和 QuietWisdomCardModalUI 本身在当前 develop 上还没有从主界面打开的入口。本刀只连接这两个已有组件，未改 GrowthJourneyDetailUI.js；挂到 Where you are 等其他正式入口留待后续。合入后仍需反向核对，未进行人工验收。
