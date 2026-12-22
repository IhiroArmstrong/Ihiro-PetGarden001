---
ledger: 桌面本地备份伴侣文件、L0 模型目录/配置与输入节律边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/desktop-model-config-backup-and-rhythm-edge-guard

状态：**跟进中**（修复 1 个真实 P2 并补回归与护栏单测；未标已验；只跑定向单测与 `check:bundle-prepush`，未在 Electron macOS 真机验证）。基线 `origin/develop` `0830bd915`。

## 审计范围

- `desktop/companion/localBackupCompanionFiles.js`
- `desktop/companion/l0ModelDir.js`、`desktop/companion/l0ModelProfiles.js`、`desktop/companion/l0Config.js`
- `desktop/inputRhythm/inputRhythmPolicy.js`、`desktop/inputRhythm/sensorBridge.js`

## 审计结论

### 真实 P2：并发写 `yin-personal-memory.json` 会写坏文件并静默丢数据

- 现象：两个 `writeLocalBackupCompanionFiles` 同时写同一文件时，`writeFile` 各自先截断再写入，内容互相交错。修复前在 1 KB / 100 KB / 2 MB 三种负载下各跑 20 轮，分别有 19 / 16 / 20 轮得到无法解析的 JSON。
- 后果：`readLocalBackupCompanionFiles` 解析失败时返回 `{ yinPersonalMemory: null }`，损坏被静默吞掉，备份导出拿到空记忆，之后的写入会覆盖坏文件。
- 可达性：写入 IPC `desktop:local-backup-write-companion-files`（`l1Ipc.js`）没有串行化，渲染层重复触发导入即可并发；`yinPersonalMemoryPersistence.js` 也直接写同一个文件。
- 最小修法：改为同目录临时文件 + `rename` 原子替换（`writeFileAtomic`）。并发写时最终文件一定是某一次写入的完整内容；写失败时删掉临时文件，原文件保持不变。修复后同样的 3 × 20 轮损坏数为 0。
- 附带变化：目标文件若是符号链接，现在替换的是链接本身，不再顺着链接写到 userData 之外；只读目录下无法新建临时文件，写入返回失败并保留旧文件（以前原地覆盖已有文件可以成功）。

### 其余模块

- `l0ModelDir.js`：空白环境变量会回落到平台默认目录；darwin 只在平台字符串精确等于 `darwin` 且 homedir 非空时生效；依次回落到 userData、desktopRoot、`./.l0-cache`。未发现 bug。已知观察（此前 issue entry 已记录为非 bug）：空白的 `FT_COMPANION_L1_MODEL_DIR` 会遮蔽 `FT_COMPANION_L0_MODEL_DIR`。显式传入 `null` 作为整个 opts 会抛错，但调用方都传对象。
- `l0ModelProfiles.js` / `l0Config.js`：未知、空白、非字符串和 `__proto__` / `constructor` 等原型键都回落到默认 profile；别名不区分大小写；三个 profile 的 minBytes ≤ expectedBytes、SHA-256 格式正确、文件名是纯 basename、URL 全部是 https。未发现 bug。单个 profile 对象本身没有 freeze，属于不可变性上的小观察，没有调用方会去改它。
- `inputRhythmPolicy.js`：偏好只认 `enabled === true`；计数会取整，负数 / NaN / Infinity 归零；文件缺失、损坏或被目录占用时返回默认值；目录路径被文件挡住时保存不抛错。未发现 bug。
- `sensorBridge.js`：重复启用时每次都会先停掉旧 helper，始终只剩一个存活；旧一代 helper 的迟到 sample / denied 会被代际号忽略；权限被拒后会停掉 helper、保留用户开关（SB-21），之后迟到的 sample 也不会复活；spawn 抛错时开关回退为关；非 darwin 不启动。未发现 bug。
- 观察（未改）：原生层监听的是子进程 `exit` 而不是 `close`。如果 stdout 数据在 `exit` 之后才被处理，`onSample` 会把已退出的 helper 重新标成 `helperAlive: true`。人工暂停 stdout 读取可以复现；正常情况下 10 次运行都是 sample 先于 exit，所以没有按真实 bug 处理，留给后续判断。

## 新增测试

- `desktop/companion/localBackupAndModelConfigEdgeGuard.test.js`（23 条）：备份读写往返、null 清空、忽略无关 bundle、非法目录与 NUL 路径、损坏 / 截断 / 目录占位、只读目录、不可序列化 payload、符号链接不被穿透、并发写不产生坏 JSON、并发读只看到完整内容；模型目录的环境变量与平台回落；profile 默认值、别名、原型键、一致性；l0Config 常量与低配内存判定。
- `desktop/inputRhythm/inputRhythmEdgeGuard.test.js`（17 条）：偏好与特征归一化、损坏文件、保存失败、清理幂等；重复启停、旧代回调、权限拒绝、helper 退出、异常 sample、spawn 抛错、非 darwin、bootIfEnabled、clear、窗口过期。helper 全部用注入的假对象，不启动子进程。

## 验证

- Node 24 与 Node 20.20.2：新增 40 条 + 相关既有单测，156/156 通过。
- `desktop/desktopUpdaterIpcSpeechPersistenceBoundaries.test.js` 在 Node 24 下 9/9 通过；Node 20 无法加载它，因为它 import 了 `node:module` 的 `registerHooks`（Node 22.15+ 才有），这是既有文件的问题，与本刀无关。
- 把新增备份测试指向修复前的源码时，有 4 条失败（并发写 ×2、符号链接、只读目录），说明测试能抓住这个 bug。

未动：`desktop/main.js`、`src/main.js`、`ISSUE_LEDGER.md`、`TEST_TRACKER.md`。
