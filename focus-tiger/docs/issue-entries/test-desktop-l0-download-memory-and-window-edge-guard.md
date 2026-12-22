---
ledger: 桌面 Yin 记忆持久化、L0 模型下载/SHA 校验与窗口布局/置顶/全局快捷键边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/desktop-l0-download-memory-and-window-edge-guard

状态：**跟进中**（修复 2 个模块中的真实 P2 并补回归与护栏单测；未标已验；只跑定向单测与 `check:bundle-prepush`，未在 Electron macOS 真机验证）。基线 `origin/develop` `0830bd915`。

## 审计范围

- `desktop/companion/yinPersonalMemoryPersistence.js`
- `desktop/companion/l0Download.js`
- `desktop/companion/l0GgufSha256.js`
- `desktop/windowLayout/windowLayoutPolicy.js`
- `desktop/alwaysOnTop/alwaysOnTopPolicy.js`
- `desktop/globalSitHotkey/globalSitHotkeyPrefs.js`、`desktop/globalSitHotkey/globalSitHotkeyRegister.js`

## 审计结论

### 真实 P2：`yinPersonalMemoryPersistence.js` 原地写 `yin-personal-memory.json`

- 根因：`writeStateUnlocked` 用 `writeFile` 原地覆盖，先截断再写。进程在写入中途被杀、断电，或与备份导入（`localBackupCompanionFiles.js`，写同一个文件）交错时，可能留下半截 JSON。
- 后果：`readStateUnlocked` 解析失败时静默返回空状态；下一次保存会把空状态写回去，记忆、同意状态和 opt-out 记录就此丢失。另外，目标路径若是符号链接，会顺着链接写到 userData 之外。
- 修复前复现：连续两次写入后 inode 不变（原地写）；把 `yin-personal-memory.json` 做成指向外部 `victim.txt` 的符号链接后调用 `setYinPersonalMemoryConsent`，`victim.txt` 被写成记忆 JSON。
- 最小修法：与上一刀备份文件的修法一致，改为同目录临时文件 + `rename` 原子替换（`writeFileAtomic`）。失败时删除临时文件，旧文件保持不变；`rename` 替换的是符号链接本身，不会穿透。进程内的 `withFileLock` 串行化原本就有效（并发 25 次 opt-out 无丢失），保持不变。
- 修复后：inode 每次变化；外部 `victim.txt` 保持 `ORIGINAL`；写入进行中并发读取 40 次，每次都能解析。
- 附带变化：只读目录下无法新建临时文件，写入会失败并保留旧文件（以前原地覆盖已有文件可以成功）。

### 真实 P2：`l0Download.js` 残留 `.part` 后源站不支持 Range，或缓存路径被目录 / 符号链接占用，导致每次启动都失败

- 断流后非 Range 200 重试死锁：断流会留下 `.part`。如果源站忽略 `Range`，对 `bytes=N-` 返回 200，下载就抛 `model_download_source_no_range`，而 `.part` 会保留下来给续传用。结果之后每次启动都重复同样的失败，模型永远下不完。`l0Child.js` / `l1Child.js` 的调用方都不会清理。修复前：连续两次调用都失败，`.part` 仍在。
- 路径被占用：
  - dest 路径是目录时，`recoverIncompleteDest` 会把它改名为 `.part`，之后每次都报 `model_download_mirror_length_mismatch`。在 `minBytes` 较小的调用里（例如 guided meditation 包装层），目录的大小还可能被当成「已缓存完成」，直接返回成功，但 dest 其实是目录。
  - `.part` 路径是目录时，每次都报 `mirror_length_mismatch`。
  - `.meta.json` 路径是目录且存在残留 `.part` 时，每次都报 `EISDIR`。
  - `.part` 是指向缓存目录之外文件的符号链接时，会顺着链接覆盖那个文件。
- 最小修法：
  1. 开始时用 `lstat` 检查 dest、`.part`、`.meta.json`，凡不是普通文件的节点都删掉（只删符号链接本身，不删它指向的目标），做法与 guided meditation 那一刀一致。
  2. 整轮下载以 `model_download_source_no_range` 失败时，丢弃 `.part` 和 meta，从 0 字节重下一次。只重试一次。
- 修复后：上述场景第一次调用就能下载完成，外部目标文件内容不变。
- 有意不改：`model_download_mirror_length_mismatch` 不做「丢弃 `.part` 重下」。镜像 HEAD 失败或长度不一致时也会报这个错，如果因此删掉几 GB 的半成品，会白白重下。由此带来的遗留问题：超过远端长度的 `.part` 仍会一直报 `mirror_length_mismatch`，需要手动删除。`docs/LAB_SCRIPT_CONVENTIONS.md` 也写了超量 `.part` 不自动删了重下。记为观察。
- 既有测试 `src/core/desktopCompanionL0Download.test.js` 中「keeps .part when a source answers 200 instead of 206」原本断言的正是这个死锁行为，已改为断言从 0 字节重下并完成，没有删除断言。

### 其余模块

- `l0GgufSha256.js`：空文件摘要正确；期望值大小写和首尾空白都能接受；期望值缺失、非字符串或格式错误时报 `model_sha256_expected_missing`；文件缺失时报 `model_sha256_file_missing`；路径是目录时报 `EISDIR`，且 fd 在 `finally` 中关闭；无权限时报 `EACCES`。未发现 bug。
- `windowLayoutPolicy.js`：非对象、尺寸过小、NaN、Infinity 的 bounds 返回 null；副屏负坐标会保留；工作区异常时 companion 位置仍是有限数；损坏、非对象或被目录占用的配置回落到默认值；保存失败不抛错。未发现 bug。观察：从 companion 切回 regular 时，保存的 normalBounds 坐标不会按当前显示器工作区校正。如果当时外接显示器已断开，窗口可能落在屏幕外；macOS 通常会把窗口拉回可见区域，而且修正逻辑在 `desktop/main.js`（本刀禁改），所以只记录，没有改。
- `alwaysOnTopPolicy.js`：只有严格的 `enabled === true` 才算开启；损坏或非对象配置回落到关闭；保存失败时返回当前已保存的值。未发现 bug。
- `globalSitHotkeyPrefs.js`：损坏、非对象、保留键（T10、Control+Option）都会回落到默认快捷键；非法保存会被拒绝，并保留原值；写入失败返回 `write-failed`。未发现 bug。
- `globalSitHotkeyRegister.js`：注册冲突或抛错时保留之前的绑定，不会先注销再注册；切换时不会注销 T10；重复注销、空参数、T10、`globalShortcut` 为 undefined 都不会抛错。未发现 bug。观察：如果 `previousAccelerator` 传入未规范化的默认常量 `Command+Control+Shift+S`，它与规范化后的 `Control+Shift+Command+S` 字符串不相等，于是会把自己注销掉。实际调用方 `globalSitHotkeyIpc.js` 启动时传的是 `''`，之后传的 `current` 已被规范化，所以走不到这条路径，没有按真实 bug 处理。

## 新增测试

- `desktop/companion/l0DownloadMemoryShaEdgeGuard.test.js`（30 条）：记忆原子替换、符号链接不穿透、写入期间并发读、并发更新不丢失、目标为目录或只读目录时不泄漏临时文件、损坏 JSON、非法目录；下载的非 Range 残留、续传保留、断流保留 `.part`、dest/`.part`/meta 被目录占用、`.part` 符号链接、dest 悬空符号链接、超量 `.part` 观察、离线、403/404、重定向、SHA 不匹配后清理；SHA 的目录、悬空链接、非字符串期望值、大小写、无权限。
- `desktop/windowAndHotkeyEdgeGuard.test.js`（20 条）：窗口 bounds 与工作区边界、损坏配置、保存失败、离屏恢复观察；置顶归一化与保存失败；快捷键损坏配置、非法保存、写入失败、注册冲突、抛错、重复注册、T10 保护、注销幂等。
- 把新增测试放到修复前的源码上运行，有 10 条失败（记忆 4 条、下载 6 条），说明测试能抓住这些 bug。

## 验证

- Node 24 与 Node 20.20.2：新增 50 条 + 相关既有单测，194/194 通过；guided meditation 缓存路径测试 7/7 通过。
- Node 20 注意：`fs.mkdirSync('/proc/<不存在>/x', { recursive: true })` 在 Node 20 下会永远空转，所以测试里改用「普通文件作为父目录」来制造写入失败。

未动：`desktop/companion/localBackupCompanionFiles.js`、`desktop/main.js`、`src/main.js`、`ISSUE_LEDGER.md`、`TEST_TRACKER.md`、`localeSliceModules.js`。
