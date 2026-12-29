---
ledger: T154-K2f Small Circle · My circle 正式挂载 The Quiet Circle 总览卡
kind: progress
status: 待合入
updated: 2026-12-29
---

# T154-K2f My circle 正式挂载 The Quiet Circle 总览卡（2026-12-29，Asia/Shanghai）

分支 feat/t154-k2f-mount-quiet-circle-overview，基线 origin/develop @ 5882ab184a2f82add103419f0c0fdedd531f1df6。未 push、未开 PR、未标已验。

## 需求对照

将已合入的暖宣纸 QuietCircleOverviewCardUI 正式挂载到 FocusCirclePanelUI，保持既有建圈、加圈、同坐、关闭和被动分享开关行为。

## 改动

- main.js 中的正式 My circle 入口使用 FocusCirclePanelUI。面板打开时，在标题和介绍下方挂载总览卡；关闭、Esc、销毁或重建总览时移除旧卡片、事件监听和定时器。关闭后返回的旧请求不会恢复卡片。
- 新增 focusCirclePanelOverview.js，通过现有接口读取公开共坐和在场数据。用户点击后才开始 5 / 10 / 20 分钟共坐或加入进行中的共坐；没有圈子时提示创建或加入，并把焦点移到创建按钮。失败时显示温和提示。
- 原有建圈、加圈、离开、复制邀请、同伴痕迹、身份设置、被动分享开关和关闭逻辑保留。
- 总览卡使用暖宣纸背景，外层 My circle 保留原有暖米毛玻璃。主按钮使用共享暖赭金渐变，次按钮使用共享暖米毛玻璃。不展示排名、连续打卡、积分或个人时长对比。
- 未命名同伴的日文无障碍标签原先由「静かな仲間」和「{name}さんの様子」拼成「静かな仲間さんの様子」，现改为「静かな輪の様子」。有名字的同伴仍使用原有格式。
- 总览卡统计标签不再使用 overflow-wrap: anywhere。新增独立三语切片保存面板状态提示，未改冻结主 JSON，未登记新存储键。

## 验证

- Node v24.24.0 与 v20.20.2 定向单测各 386/386 通过，其中新增集成单测 12 项。
- 1440×900 隔离浏览器预览：EN / JA 的已加入和未加入状态均无页面错误、无横向溢出，Esc 可关闭并清理总览。未发现按钮底色违规。面板内容变长，需要在面板内向下滚动，关闭按钮可能要滚动后才能看到；整体可接受。预览中看到日文换行和英文按钮换行，随后调整了统计标签和按钮间距。
