---
ledger: "#32-K1a Smart Moment / Your Quiet Moments：核心情境调度底座"
kind: progress
status: 待合入
updated: 2026-12-29
---

# #32-K1a Your Quiet Moments 核心调度底座（2026-12-29，Asia/Shanghai）

分支 `feat/32-k1a-quiet-moments-core`，基线 `origin/develop` @ `dbaa3861d0b80110fb3033fae556b3297ebf1288`。纯新增、纯逻辑；未挂载 UI，未推送，未开 PR，未标已验。

## 内容

- `src/core/quietMoments/`：内置 beforeWork、afterMeeting、afterLongStretch、afterWork、weekendMorning、beforeSleep 六种情境。核心目录默认启用六项；每项可单独开关。
- 本地时间窗口、工作日 / 周末 / 每天匹配、跨午夜窗口、每日 / 窗口去重与冷却。每次评估最多返回一条提醒。
- 只读检查现有共享提醒额度，跨日检查也不会写入额度；实际展示时由 #32-K2 调用额度扣减。勿扰、静默时段及 T139 全局静音会抑制提醒。
- afterLongStretch 支持 60 / 90 分钟，默认 60；接收只读 `idleSeconds`，空闲达到 300 秒清零。每个连续使用段只提醒一次，休息后重新启用。
- afterMeeting 携带 `samatia://practice?start=grounding`、本地 .ics 导出桥接和 Apple Shortcuts 引导元数据。
- 所有触发结果均为温和提示，不强制聚焦主窗口，不请求日历权限，不监控应用内容。
- `src/locales/slices/quiet-moments.json`：EN / JA / ZH 独立文案。

## 给 #32-K2 的接口

统一从 `src/core/quietMoments/index.js` 导入。

- `createQuietMomentsScheduler({ storage, now, quotaManager, quotaProbe, getDndState, getGlobalMute })`
- `storage` 为 `{ read(), write(state), clear?() }`，默认为内存适配器；读取兼容对象与 JSON 字符串。持久化键登记留待 #32-K2。
- `evaluate(context)` 记录触发；`preview(context)` 不保存；`notifyMeetingEnded(context)` 处理用户主动发出的会议结束信号。
- `sampleActivity({ idleSeconds, now })` 接收桌面端空闲秒数；桌面端休眠或恢复时可调用 `resetActivity()`。
- `store.updateMoment()`、`setEnabled()`、`setLongStretchThreshold()`、`setQuietHours()`、`clear()` 修改偏好。
- `buildAfterMeetingIcsOptions()` / `buildAfterMeetingIcs()` 在用户主动导出时生成本地日历文件内容。

## 原始需求对照

需求原文：「#32-K1a（Smart Moment / `Your Quiet Moments` · 核心情境调度底座，纯逻辑不碰存储键登记）」。本刀仅完成核心逻辑；界面、持久化登记和桌面 IPC 尚待 #32-K2。合入后仍需反向核对，不能据此视为整个功能闭环。未运行浏览器或人工验收。
