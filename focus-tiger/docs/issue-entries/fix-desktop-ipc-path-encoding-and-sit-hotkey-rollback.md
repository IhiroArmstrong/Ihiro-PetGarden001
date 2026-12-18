---
ledger: Wave 10-R 桌面壳 IPC / preload / 窗口快捷键边界体检
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/desktop-ipc-path-encoding-and-sit-hotkey-rollback · 云端路径编码穿越 + 入坐快捷键注册失败回滚

基线：`origin/develop` `87faf838`。不改 `ISSUE_LEDGER.md`，不标已验。

## 根因与修复

| 项 | 文件 | 说明 |
|---|---|---|
| P1 云端 IPC 路径 | `desktop/ipcGuard.js` | `isAllowedCloudApiPath('/api/%2e%2e/admin')` 原先放行，但 `new URL(base + path)` 会解析成 `/admin`，绕过 `/api/` 前缀。现改为解码 + WHATWG resolve 双检，并拒绝 query/hash/控制字符。 |
| P1 入坐快捷键 | `desktop/globalSitHotkey/globalSitHotkeyRegister.js` + `globalSitHotkeyIpc.js` | 旧逻辑先 `unregister` 再 `register`；新键注册失败时旧绑定已丢，偏好还可能写成坏值。现改为先注册成功再卸旧键；IPC 先校验再注册，失败不写盘并保留内存中的旧加速键。 |
| P1 偏好写入 | `alwaysOnTop` / `windowLayout` / `floatingMarker` / `inputRhythm` / `globalSitHotkeyPrefs` | `writeFileSync` 无 `try/catch`，磁盘只读或满时 IPC 会抛错。写入失败时回落为当前已加载偏好。 |
| P1 非有限数值 | `inputRhythm/inputRhythmPolicy.js` | `Infinity`/`NaN` 会被写进 features。现用 `Number.isFinite` 钳到 0。 |

## 单测

- 新增 `desktop/ipcGuard.test.js`（编码穿越 / query / NUL）
- 扩展 `globalSitHotkeyRegister.test.js`、`globalSitHotkeyIpc.test.js`（注册失败保旧绑定）
- 扩展 `alwaysOnTopPolicy.test.js`（只读路径写失败回落）
- 扩展 `src/core/inputRhythmPolicy.test.js`（Infinity/NaN 钳制）

范围外：`speechProvider` 单测在 Linux 箱上因默认 `process.platform !== 'darwin'` 失败（测试未注入 `platform: 'darwin'`），属环境门禁，非本刀产品缺陷，未改。
