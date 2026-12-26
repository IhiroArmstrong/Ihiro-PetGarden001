# Local AI 模型演进与三层解耦架构预留说明（面向新一代 120B 本地 AI 电脑）

- **日期**：2026-12-26 (UTC+8)
- **拍板人**：Armstrong He
- **代码基准**：`IhiroArmstrong/Ihiro-PetGarden001` · `origin/develop @ f806b39dc`（只读核查）
- **建议入仓路径**：`focus-tiger/docs/LOCAL_AI_MODEL_EVOLUTION_AND_DECOUPLING.md`

---

## 1. 背景与目标

随着新一代个人 AI 电脑芯片（如面向消费级桌面/笔记本、可运行 ~120B 参数本地大模型的 RTX Spark 等平台）预计于今年秋天普及，Samatia 需要提前守住一条清晰的架构边界：

- **今天（首包）**：继续使用已确认选型的默认本地小模型（`Gemma-4-E4B-it-UD-Q4_K_XL`，约 4.22 GB），不因提前适配 120B 硬件而拖慢首包。
- **未来（AI 电脑普及后）**：用户换到高内存/高算力 AI 电脑时，能够平滑升级到更强的本地模型（14B / 32B / 70B / 120B），**无需手动卸载重装**，也**无需为每个 App 重复下载 60–80 GB 模型占满硬盘**。

---

## 2. 硬性架构纪律（从现在起全员遵守）

1. **严格保持 L0 / L1 / L2 三层隔离**：
   - **L0（模型与资产层）**：`desktop/companion/l0ModelProfiles.js`、`l0Download*.js`、`l0DiskSpace.js`、`l0ModelDir.js` —— 只负责模型清单、硬件分档、下载/校验/磁盘清理。
   - **L1（运行时与推理提供层）**：`desktop/companion/l1Runtime.js`、`l1Child.js`、`l1Hold.js` —— 只负责把结构化 prompt 送给本地推理后端并返回原始文本；后续抽象为可替换的 `LocalModelProvider` 接口。
   - **L2（人设、共修上下文与安全/危机护栏层）**：`desktop/companion/l2Persona.js`、`l2Sanitize.js`、`l2MedicationDosageBoundary.js`、`outputGateBridge.js` 等 —— **永远独立于底层模型**。
2. **禁止裸连绕过 L2**：无论底层换用 4B、32B 还是 120B 本地模型（包括未来接入用户本机已有的外部本地 AI 服务），所有输入/输出都必须经过 Samatia 的 L2 人设约束、共修上下文与 T124 安全/危机转介闸门。
3. **上层业务与 UI 禁止新增模型名、`.gguf` 文件名或固定体积（如 `4.22 GB`）的硬编码**：所有面向用户的模型显示名与体积提示，后续新代码一律由主进程当前生效的 profile 元数据动态下发。

---

## 3. 现状快检（`origin/develop @ f806b39dc` · 无需首包前紧急任务）

经扫描 `focus-tiger/src/`（排除单测），目前 L0 / L1 / L2 隔离整体非常干净，**首包前无需为此开紧急任务**。仅存在 3 处极轻量的静态写法，留作 R1.x 接远端分档清单时顺手改为动态读取即可：

1. `focus-tiger/src/core/desktopCompanionGate.js`（L98–100）：本地映射了 3 个 `modelId -> displayCode`（`Model4E4` / `Model317`）；后续改为直接读取主进程 `l0ModelProfiles` 返回的 `displayCode`。
2. `focus-tiger/src/ui/ConfideFreeLocalAiTrialNotice.js`（L35 / L43 / L51）：三语试用提示文案里静态写了 `4.22 GB`；后续改为按当前推荐 profile 的 `expectedBytes` 动态插值。
3. `focus-tiger/src/ui/localModelDownloadCopy.js`（L16 / L61 / L105）：三语下载说明文案里静态写了 `4.22 GB`；后续同上改为动态插值。

---

## 4. 面向 120B 本地 AI 电脑的两条演进路径（R1.x / 新硬件上市前落地）

### 路径 A（主路径 · 面向所有普通用户）：硬件自动分档 + 远端签名白名单 + Electron 自动更新
- **远端模型清单（只读、带硬件门槛与 SHA256）**：通过既有 Cloudflare Worker 远端参数层下发经我们跑过 T124 盲测与人设验证的模型白名单（含 `minRamGb` / GPU 档位、`expectedBytes`、`expectedSha256`、`promptFamily`、多镜像 URL）。
- **无感升级机制**：
  - 若新模型兼容当前内置 `node-llama-cpp` 的 GGUF 格式：仅靠远端清单即可提示高配用户一键升级到 14B/32B/70B/120B，并自动清理旧的 4.22 GB 模型文件释放空间，**无需重装**。
  - 若新一代芯片或 120B 新架构（如新 MoE 格式/新 GPU 后端）需要新版底层推理引擎：通过 **Electron 应用内自动更新**推送新版引擎，再与远端清单联动生效，用户同样**无需手动卸载重装**。

### 路径 B（进阶路径 · 解决 120B 时代硬盘重复占用）：`LocalModelProvider` 标准接口 + 接管本机已有 AI 服务
- 将 `l1Runtime.js` 底层调用抽象为统一的 `LocalModelProvider` 接口：
  - **默认实现**：内置 `node-llama-cpp` 子进程（开箱即用，零外部依赖）。
  - **进阶实现**：连接本机 `127.0.0.1` 的标准 OpenAI 兼容本地端点（如 Ollama、LM Studio 或新一代 AI PC 系统内置的本地大模型服务）。
- **核心约束**：仅允许环回地址（`127.0.0.1` / `localhost`）以守住本地隐私承诺；所有响应照常强制经过 L2 人设与 T124 安全/危机护栏；设置页始终保留「一键切回官方默认本地模型」的安全退路。

---

## 5. 分阶段节奏

- **首包前（现在）**：不开新紧急任务；全员开发遵守第 2 节三层隔离与禁硬编码纪律。
- **首包后（R1.x，今年秋天新 AI 电脑普及前）**：
  1. 将 `l0ModelProfiles` 接入远端只读白名单 + 本机内存/硬件分档探测，顺手把第 3 节的 3 处静态文本改为动态读取；
  2. 抽出 `LocalModelProvider` 接口，补齐高级设置中的「连接本机已有本地 AI 服务（`127.0.0.1`）」选项与一键回退。
