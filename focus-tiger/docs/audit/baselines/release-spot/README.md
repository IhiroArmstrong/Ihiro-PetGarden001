# 发布前人工抽检 · 基准录屏

> 消费方：[release-pre-ship-checklists.md](../../../release-pre-ship-checklists.md) §基准录屏。  
> **只收 `.mp4`**（或 PO 拍板的一种无损容器）；不进 Git LFS 大文件前先 PO 确认仓策略。**本文参数写死**——任一项与基准不一致 = 须换 tip 重录全套六段，否则不可并排对比。

## 何时录

- **触发**：PO 在 develop（或待发 stable tag）上**书面点头**该 tip 可作主观参照。  
- **谁录**：PO 或 PO 指定一人（与发版抽检人可同人）。  
- **录几次**：每个点头 tip **一套**六文件；product 语义大变时再录，不要每个 patch 都换。

## 写死参数（全套六段相同）

| 项 | 固定值 |
|---|---|
| **macOS** | 同一台机器型号记入文件名旁 README 提交说明（例：MacBook Pro M3） |
| **系统勿扰** | **开**（Focus / 勿扰），录制期无通知横幅 |
| **系统音量** | 50%；耳机：**有线** Apple 耳机或 PO 指定型号，全程不换 |
| **产品语言** | **en**（英文 UI / 脚本课）；窄屏段仍 en |
| **实验室** | 每段前：**重置全部本地状态** → 硬刷新 |
| **`?tasteLayer`** | **0**（关品味 overlay；叠化基准必须在此口径） |
| **`?product=1`** | **必带**（产品壳） |
| **Voice 播报** | Electron 段：**开**（音符面板 · 练习引导开关 ON） |
| **Electron 窗** | 打包 **release 候选 DMG** 或 PO 确认的签名试包；**宽屏** 视口 **1280×800**（窗口尺寸固定，非全屏） |
| **Safari** | **同一台 Mac** · 独立窗口 **1280×800**；**非** Electron 内嵌 |
| **Safari 375 段** | 响应式 **375×812**（DevTools 设备框；用 **Safari Responsive Design Mode**，记录为同一浏览器） |
| **帧率** | 屏幕录制 **30 fps**；Export **H.264** · **1920×1080** 画布（录屏软件默认即可，但六段须同一软件设置） |
| **Vite / QA** | `develop` QA worktree · `:5173` **或** Electron 文件协议壳——按段说明二选一，**不可混** |

## 六段清单（文件名 `<tip>` = `git rev-parse --short origin/develop`）

| 文件 | 浏览器 / 壳 | 视口 | 路径摘要 | 最短时长 |
|---|---|---|---|---|
| `practice-voice-honesty-3m-<tip>.mp4` | Electron | 1280×800 | Idle → Honesty → ≤3 min 呼吸引导一段 | 含 2 句完整 Voice |
| `guided-script-short-<tip>.mp4` | Electron | 1280×800 | ⋯ → Guided meditation → **英文脚本**短课 | ≥60s，含 1 步静默 |
| `guided-video-short-<tip>.mp4` | Safari | 1280×800 | 成片短课播放 **30s**（有网） | 30s |
| `yin-capcut-idle-tap-<tip>.mp4` | Electron 前 15s + Safari 后 15s **或** 两段各存 `-electron`/`-safari` 后缀 | 1280×800 | 摸头→Idle + Arrival Choose 点头各 **1** 次 | ≥20s |
| `breath-8cycles-375-<tip>.mp4` | Safari | 375×812 | Quick Start 或 Honesty → **8** 个完整呼吸周期 | 8 周期 |
| `cold-start-idle-10s-<tip>.mp4` | Safari 5s + Electron 5s（或 `-safari`/`-electron`） | 375 + 1280 | 清空后硬刷新 Idle **前 10s** 无操作 | 10s |

提交录屏时 PR：**只加 mp4 + 本 README 不改正文参数**；PR 描述写 `基准 tip: <full hash>`。

## 换 tip 规则

- **必须重录全套**：产品可见动画、Voice、冥想脚本/成片、默认 Idle 口径、Breath 节拍逻辑任一变更。  
- **可不重录**：纯文档 / 仅后端 / 与上表无关的模块，且 PO 书面写「沿用 `<旧tip>` 基准」。  
- 新文件 **不得覆盖** 旧 tip 文件名；旧基准保留供对比。