# T143 · 首练后菜单栏开启引导与 iPhone Companion 候补名单入口 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-29` – `2026-12-29`，共 1 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t143-menubar-opt-in-guide-and-iphone-waitlist.md`
> **关联 Epic**：`待核对（桌面留存与增长线）`

---

## 1. 目标

在首次练习后提供温和的 macOS 菜单栏开启引导，并接入 iPhone 伴侣应用候补名单（Waitlist）收集入口。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `075ba2b4b`（2026-12-29）：feat(t143): first-practice menu-bar opt-in guide and iPhone Companion Waitlist entries (#2860)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/docs/issue-entries/feat-t143-first-practice-menubar-guide-and-ios-waitlist.md`
- `focus-tiger/src/locales/slices/t143-menubar-guide-and-ios-waitlist.json`
- `focus-tiger/src/ui/WideIdleMoreMenu.js`
- `focus-tiger/src/ui/firstPracticeGentleTriggerTip.js`
- `focus-tiger/src/ui/firstPracticeGentleTriggerTip.test.js`
- `focus-tiger/src/ui/iphoneCompanionWaitlistEntry.js`
- `focus-tiger/src/ui/t143MenubarGuideAndIosWaitlist.test.js`
- `marketing-site/index.html`
- `marketing-site/ja.html`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
