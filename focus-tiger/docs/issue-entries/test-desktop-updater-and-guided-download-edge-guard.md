# test-desktop-updater-and-guided-download-edge-guard

- 分支：test/desktop-updater-and-guided-download-edge-guard
- 基线：origin/develop 0830bd915
- 类型：桌面端边界审计 + 离线护栏单测 + 2 处真实 P2 修复（引导冥想下载缓存）
- 状态：待人工验收（未标已验）

## 审计范围

| 模块 | 结论 |
| --- | --- |
| desktop/updater/updaterRuntime.js | 稳健。mas/setapp 与未打包 dev 下禁用；并发 check 单飞；并发 download 由 phase 切换挡住；失败只写稳定码 update_failed，原始异常只进日志；进度 NaN/越界钳位；dispose 清定时器与监听。 |
| desktop/updater/updaterIpc.js | 稳健。重复 attach 先 removeHandler；fake-state 仅 dev，非对象/数组/非字符串 phase 回退 available。 |
| desktop/guidedMeditation/guidedMeditationDownload.js | 发现 2 处真实 P2（见下），已最小修复。路径穿越、符号链接逃逸、sha256 不符删缓存、并发单飞均正常。 |
| desktop/guidedMeditation/guidedMeditationIpc.js | 稳健。null/非对象/数组 payload 返回稳定 invalid 码；URL 仅允许 https media.twinsology.com（无凭据、无自定义端口）；异常经 stableGuidedMeditationDetail 脱敏。 |
| desktop/practiceDeepLinkDispatch.js | 稳健。非字符串、仿冒 host/端口/scheme 归 foreign；越界或非数字 min 归 discard；practiceShare id 限 10–32 位字母数字；生产 load URL 固定 focus-tiger://app/index.html。 |

## 修复的真实 P2

1. 中途断流后若源站不支持 Range，引导冥想该课永久下载失败。
   - 根因：ensureGuidedMeditationCached 复用 companion/l0Download.js 的断点续传。断流后留下 .part；下次续传带 Range: bytes=N-，若源站忽略 Range 返回 200，下载器报 model_download_source_no_range 并保留 .part，之后每次重试都重复失败。
   - 修法：捕获 model_download_source_no_range / model_download_mirror_length_mismatch 时删除该条目的 .part 与 .meta.json，从 0 字节重下一次；仍失败则照常抛出。
2. 缓存目标路径或 .part 路径被目录占用时，该课每次都失败（EISDIR / mirror_length_mismatch）。
   - 修法：下载前若 dest 或 .part 存在但不是普通文件，先移除该节点再继续。

未改 companion/l0Download.js（共享下载器），修复仅在引导冥想封装层。

## 观察（未改）

- 目录清单 sha256 为空（尚未上传）时，已存在的 0 字节缓存文件会被当作命中返回；正常下载流程不会产出 0 字节 dest，暂记观察。

## 新增单测

- desktop/guidedMeditation/guidedMeditationDownloadAndIpcEdgeGuard.test.js（14）
- desktop/updaterAndDeepLinkEdgeGuard.test.js（16）

全部离线：fetch 为本地 mock，electron-updater 用内存 EventEmitter 替换，临时文件在 /tmp 并于 afterEach 清理。
