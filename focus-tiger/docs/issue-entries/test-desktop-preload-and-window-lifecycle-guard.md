---
ledger: 桌面端 preload / IPC 桥接与窗口生命周期边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 桌面端 preload / IPC 桥接与窗口生命周期边界审计补测

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 与 `TEST_TRACKER.md` 已有行。本支基于 `origin/develop` `205b6b402`，只新增测试与本条目，不改业务代码。零 Chromium、纯离线、不联网。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| `desktop/preload.js` | 稳健。五个门控标记（companion、voiceInput/systemTts 的 probe 与 product）只在 `sendSync` 严格返回 `true` 时才挂出对应桥；`sendSync` 抛错时按不允许处理，常驻桥仍正常暴露。暴露对象上没有 `ipcRenderer` / `require`。布尔类 setter 统一 `Boolean()` 归一。`guidedMeditation` / `updater.fakeState` / `systemTts.speak` 缺省 payload 归一为 `{}`。订阅：非函数回调返回空操作退订且不注册；payload 类订阅只透传 payload，不透传 Electron event；信号类订阅不带参数；退订幂等且只移除自身监听。 |
| `desktop/practiceDeepLinkDispatch.js` | 稳健。非字符串、空串、无法解析、其它协议、非 `app` 主机、带端口、无主机的自定义 URL 一律 `foreign`，不抛错。空 `start` 视为 `open`；非空白名单外的 `start` 为 `discard`；非法 `practiceShare` id（过短、含路径分隔符、过长）降为 `open`；结账回跳优先于练习深链。`desktopPracticeLoadUrl` 对空值稳定，生产环境不离开 `focus-tiger://app`。 |
| `desktop/windowLayout/windowLayoutPolicy.js` | 稳健。`normalizeBounds` 拒绝非有限值与小于 200 的尺寸；偏好里的 `fullscreen` 不会作为启动布局恢复；损坏 / 非对象的 `window-layout.json` 回退默认；`saveWindowLayoutPrefs` 写入失败时不抛错并回读现值。companion 尺寸判定边界含等于。 |
| `desktop/trayPolicy.js`（含产品语言偏好读写） | 稳健。红点关闭仅在 `isQuitting` 为真时退出；`product-locale.json` 损坏 / 非对象回退 `en`；产品语言只认 `ja` / `ja-*`，其余归 `en`；托盘语言只跟随产品语言，忽略系统语言。 |

### 观察项（非真实 bug，未改代码）

- `normalizeBounds` 中 `x` / `y` 显式为 `null` 或 `''` 时，`Number()` 得到 0，窗口会被放到 (0, 0)。正常写入路径不会产生这种值，只在偏好文件被手工改坏时出现，影响轻微。
- `planWindowLayout` 在缺少 `workArea` 时给出 1×1 的 companion 尺寸；`main.js` 的 `currentWorkArea` 总会返回真实显示器工作区，正常流程不会触发。
- `shouldQuitOnWindowClose(null)` 与 `resolveTrayMenuLocale(null)` 会抛错（默认参数只对 `undefined` 生效）；现有调用方都传对象或不传参。
- `saveProductLocalePrefs` 在目录不可写时会抛出底层错误（`saveWindowLayoutPrefs` 则吞掉）。调用点在 `main.js` 的 `desktop:product-locale-set`，且 `trayPolicy.js` 已被待推 bundle `fix-p1-desktop-hardening-and-tray-path` 占用，本刀不动。
- `preload.js` 当前 `voiceInput.start()` 不转发参数；待推 bundle `feat-voice-input-desktop-locale-passthrough` 会改为透传 `{ locale }`。本刀新增测试不断言 `voiceInput.start` 的参数，避免与该包合并后冲突。

## 新增测试

- `desktop/preloadBridgeLifecycleGuard.test.js`：用 mock `electron` 执行 preload 源码，覆盖门控、通道映射、布尔归一、payload 缺省、订阅生命周期。
- `desktop/desktopDeepLinkAndWindowLifecycleGuard.test.js`：深链分类边界、窗口布局规划与偏好读写边界、托盘关闭策略与产品语言偏好边界。临时目录位于 `os.tmpdir()`，在 `afterEach` 清理。

## 验证记录

- 见交付回报。
