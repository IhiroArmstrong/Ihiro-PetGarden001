# Task Brief：T119 自定义 Ritual 分享（P3 · 轻量配置分享）规格与边界

> 任务编号：**T119**（**T119-刀 1**：规格与边界锁定 · 本刀，纯文档；**T119-刀 2**：Worker + App 实现 · 后续）  
> 状态：**刀 1 规格交稿（2026-12-20）** · 范围：只写规格文档，**不写运行时代码、不部署 Worker**  
> 关联：Relates to #628（Rituals + 自定义 Ritual + 分享至 Circle）；相关切片 #649 / #650（分享至 Circle / 公开方向，**不在本任务实现**）  
> 承接：[`task-custom-rituals-p0-audit.md`](./task-custom-rituals-p0-audit.md) §7「P3 · 模板分享（配置、不带音频）」  
> 复用机制：[`RITUAL_RECIPE_A1_SPEC.md`](../RITUAL_RECIPE_A1_SPEC.md) §8「导出与分享链接（A3）」  
> 姊妹 Brief：[`task-custom-rituals-p1.md`](./task-custom-rituals-p1.md)（P1 个人库 / 执行 / 计入）  
> 进度片：[`task-entries/custom-rituals.md`](../task-entries/custom-rituals.md)

---

## 0. 大白话总结（给 PO）

「我的练习 / My Practices」已经能在本机新建、排序、执行自己的练习。P3 要补的是：**把自己的一条练习变成一条短链，发给别人；对方打开先看到预览，点「保存」后才进他自己的「我的练习」**。

分享出去的只是**步骤顺序和官方设置的 JSON**。分享者本机上传的 `user-*` 音频只存在他自己电脑上，**既不上传音频文件，也不把 `user-*` 引用带出去**；对方收到后这一项就是「无整场环境音」，按对方自己的偏好播放。

短链怎么生成、多大、多快、多久过期、怎么撤销，全部照搬「坐的配方」A3 已经写好的规则，不另发明一套。**公开广场、社区发现和内容审核不在这里做，留给 P4。**

---

## 1. 背景与承接

### 1.1 承接 P0 审计 §7

P0 审计 Brief §7「建议排期」把 **P3** 预留为「模板分享（配置、不带音频）」，把 **P4** 预留为「公开广场（等账号 / 审核）」。T119 就是 P3 的规格刀：把「轻量配置分享」的契约、硬边界与实现切片写死，供刀 2 照做。

### 1.2 已锁定口径（沿用，不改）

| # | 口径 | 来源 |
|---|---|---|
| B1 | 边界 A：自定义练习只管呼吸 / 静默 / 钟声 / 一句提示的顺序，套在现有播放壳与完成记账上；与「坐的配方」数据、存储、入口分开 | P0 审计 §0 / §1.1 |
| B3 | V1 为**私有**自定义；公开 UGC / 广场后置 | P0 审计 §1.1 |
| B9 / P6 | 用户上传音频 V1 **仅本机**；备份不含音频字节，缺 `user-*` 文件降级静音 | P0 审计 §1.1、§6 P6 |
| P1 | 环境音为整场设置 `ambientSoundId`，不是可排序步骤 | P1 Brief §2 |
| P5 | 单条最多 **12** 步 | P1 Brief §2 |

### 1.3 本刀目标

1. 锁定 P3 分享的载荷、短链、限速、生命周期、撤销、发布顺序与接收流程。  
2. 锁定硬边界（音频、P4、首包范围）。  
3. 给出 T119-刀 2 的切片、触碰文件边界与验收清单。

### 1.4 本刀不做

- 不写 `src/`、`cloud/`、`desktop/`、`e2e/`、locale 或产品脚本。  
- 不改 `TASKS.md`、`ISSUE_LEDGER.md`、`TEST_TRACKER.md`；进度只追加到 `task-entries/custom-rituals.md`。  
- 不改 P0 审计正文、P0 / P1 Brief 正文、`RITUAL_RECIPE_A1_SPEC.md`。

---

## 2. 分享载荷（只含步骤与官方设置）

### 2.1 来源结构（现网，基线 `origin/develop` `9e1578821`）

- 存储键：`focus-tiger.custom-rituals.v1`（`src/core/customRitual/customRitualStore.js`）。  
- 单条字段（`src/core/customRitual/customRitualSchema.js`）：`id` · `title` · `locale` · `origin` · `createdAt` · `updatedAt` · `ambientSoundId` · `steps[]`。  
- `steps[]` 只有四类 `kind`：`breath`（`inhaleSec` / `holdSec` / `exhaleSec` / `waitSec` / `rounds`）、`silence`（`durationSec`，可选 `intervalBellSec`）、`bell`（`role`: `open` \| `interval` \| `close`）、`prompt`（`text`，≤ 120 字）。  
- `ambientSoundId`：官方 id \| `null` \| 本机 `user-*`（前缀见 `src/audio/UserAmbientLibrary.js` 的 `USER_AMBIENT_ID_PREFIX`）。

### 2.2 分享 JSON（建议锁定 · 刀 2 实现时以此为准）

分享一条练习，**不分享整个库**。外层带分享格式标识，内层是一条规范化后的练习：

```json
{
  "kind": "custom-ritual-share",
  "shareVersion": 1,
  "ritual": {
    "schemaVersion": 1,
    "title": "Evening close",
    "locale": "en",
    "ambientSoundId": null,
    "steps": [
      { "kind": "bell", "role": "open" },
      { "kind": "breath", "inhaleSec": 4, "holdSec": 0, "exhaleSec": 6, "waitSec": 0, "rounds": 6 },
      { "kind": "silence", "durationSec": 300 },
      { "kind": "prompt", "text": "Notice one thing you can hear." },
      { "kind": "bell", "role": "close" }
    ]
  }
}
```

| 字段 | 规则 |
|---|---|
| `kind` | 固定 `"custom-ritual-share"`；用于和坐的配方 JSON（含 `moments.*`）区分，配方 JSON 一律拒绝 |
| `shareVersion` | 从 **1** 起；过高拒绝 |
| `ritual.schemaVersion` | 沿用自定义练习 `schemaVersion`（当前 1）；过高拒绝 |
| `ritual.title` | 1–40 字，纯文本，渲染时转义 |
| `ritual.locale` | `en` \| `ja` |
| `ritual.ambientSoundId` | **只允许官方 id 或 `null`**；`user-*` 一律视为需剔除（见 §4） |
| `ritual.steps` | 1–12 步，仅四类 `kind`；字段按现网 schema 校验与夹取 |
| **不分享** | `id`、`origin`、`createdAt`、`updatedAt`（接收方保存时重新生成）；任何音频字节；任何本机路径、账号或设备标识 |

未知字段：**丢弃**并在预览提示，不因此拒绝（对齐配方向前兼容原则）。

---

## 3. 复用 A3 机制（`RITUAL_RECIPE_A1_SPEC.md` §8）

| 项 | 锁定约束（与 A3 一致） |
|---|---|
| 写入 | `POST` 创建分享：服务端按 §2.2 校验；不合规**拒写 KV** |
| 读取 | `GET` 按短链 id 取回，**仅返回 JSON** |
| 撤销 | `DELETE`（或等价写请求）携带 `editToken`；服务端只存 `editToken` 的**哈希** |
| 短链标识 | 随机 **base62 ≥ 10 位** |
| 体积 | 载荷 **≤ 8 KB**，超出拒绝 |
| 限速 | **POST 10/min/IP**；**GET 60/min/IP**；超限返回 **429** |
| 限速隐私 | 限速计数**仅在内存**，**不写 KV、不记埋点、不进分析库** |
| 过期 | **TTL 90 天**，每次打开（GET）**续期** |
| 发布顺序 | **先 Worker 白名单，再 App**：Worker 先上线 schema 校验、字段白名单、音频剔除/拒绝与限速；确认后再接 App 端分享 / 预览 / 保存 |

**端点与存储（建议 · 刀 2 定稿）：** 现网 `focus-tiger/cloud/src/routes/` 尚无配方 A3 分享路由，`focus-tiger/cloud/wrangler.jsonc` 也没有配方分享用的 KV 绑定。因此刀 2 **不复用** A3 的 `/api/recipes` 路径，建议新增独立路由，例如 `/api/custom-ritual-shares`（`POST`）、`/api/custom-ritual-shares/:id`（`GET` / 撤销），并新建**独立** KV 绑定（命名建议 `CUSTOM_RITUAL_SHARE_KV`），遵守 wrangler 注释「separate bindings」原则，不与 tip / membership / practice-backup 等现有 KV 混用。路由在 `focus-tiger/cloud/src/index.ts` 按现有 `url.pathname === ...` 方式登记。最终路径与绑定名以刀 2 实现 PR 为准，但上表机制约束不得放宽。

**App 打开方式（建议）：** 分享链接用 Web 查询参数携带短链 id（参数名建议 `practiceShare`，刀 2 确认不与现有 `start` / `min` 等深链参数冲突）；打开后只进入**预览**，不直接写入。Mac 桌面壳是否需要额外转发，刀 2 先只读核对 `src/core/desktopShellDeepLinks.js` 再定。

---

## 4. 硬边界

### 4.1 音频：强制剔除 / 降级本机 `user-*`，绝不传音频字节

1. **客户端导出前剔除**：生成分享 JSON 前，若 `ambientSoundId` 以 `user-` 开头（用 `isUserAmbientTrackId` 判断），置为 `null`，并在分享界面提示「本机上传的声音不会随分享发送」。  
2. **Worker 端白名单兜底**：POST 收到 `user-*` 的 `ambientSoundId` → **剥离为 `null`**（或按刀 2 选定的严格策略拒绝），绝不原样落库；未知的非官方 id 同样剥离为 `null`。  
3. **绝不传输任何音频字节**：分享载荷、KV 记录、GET 响应中不得出现音频文件内容、base64 / `data:audio/`、`audioBytes` / `audioData` / `fileBytes` 等字段（可沿用 `customRitualBackup.js` 中检测音频载荷的思路）；出现即拒绝。  
4. **接收端降级**：预览与保存后的练习 `ambientSoundId` 为官方 id 或 `null`；为 `null` 时按接收者自己的偏好播放，不报错。  
5. 官方 `soundId` 白名单以应用内置清单为准；Worker 侧清单副本须与之一致（对齐 A1 §4「先部署 Worker，再发 app」）。

### 4.2 公开广场与审核留给 P4

- 本任务**只做点对点短链分享**。  
- **不做**：公开广场、社区发现 / 列表 / 搜索、点赞排行、内容审核、举报、账号体系。以上留到 **P4**。  
- 不接入 #649 / #650 的 Circle 留痕管子。

### 4.3 首包范围：Mac 宽屏 + 新用户

- 首包仅聚焦 **Mac 宽屏（`1440×900` / `1280×800`）** 与 **新用户**。  
- 产品尚未公开发布，**没有老用户迁移 / 兼容负担**：不需要为旧版本客户端做分享格式迁移。  
- 375 / 390 窄屏与移动端适配不在首包范围，后续另排。

### 4.4 其它不变量

- 不写入 `focus-tiger.ritual-recipe.v1`，不改坐的配方 schema / 存储。  
- 不新建平行仪式引擎或平行练习账本；分享不改变完成计入（仍为 `custom-ritual` 基线源）。  
- 沿用现有权益 `ritual.custom.access`（`src/core/customRitual/customRitualAccess.js`）：未解锁用户保存分享练习时，按现有「我的练习」锁定规则处理，不借分享绕过。  
- `focus-tiger/src/main.js` 当前 **7654 行**，上限 7655：**刀 2 不得增加 `main.js` 行数**；分享入口与预览接线放在 `src/ui/` / `src/core/customRitual/` 既有模块内。

---

## 5. 接收端流程：先预览，再显式保存

1. 打开分享链接 → App 用短链 id `GET` 取回 JSON → 客户端再跑一遍 §2.2 校验与 §4.1 音频剔除（不信任服务端之外的任何来源）。  
2. 展示**预览**：标题、步骤顺序与各步要点、整场环境音（官方名或「无」）、校验提示（如「已忽略本机音频」「已忽略未知字段」）。  
3. 用户**显式点击「保存到我的练习」**后，才作为**新条目**写入 `focus-tiger.custom-rituals.v1`（`origin: "user"`，新 `id` 与时间戳）。  
4. **绝不**覆盖当前默认、**绝不**覆盖或改写库中已有练习、**绝不**静默写入；点「取消 / 关闭」则什么都不写。  
5. 库达到软上限（现网 `CUSTOM_RITUAL_LIBRARY_SOFT_LIMIT = 50`）时，保存失败并给出可见提示。  
6. 链接不存在 / 已撤销 / 已过期 / 429 / 校验失败：预览不打开，给出可读提示，不写入任何数据。

---

## 6. T119-刀 2（Worker + App 实现）切片规划

> 刀 2 须在本规格经 PO 确认后另开分支实现；每个切片单独可测，按「先 Worker 白名单，再 App」顺序合并 / 部署。

### 6.1 切片拆分

| 切片 | 内容 | 依赖 |
|---|---|---|
| **刀 2a · Worker 白名单接口** | 新增分享路由（创建 / 读取 / 撤销）；schema 与字段白名单校验；`user-*` 与未知音频 id 剥离、音频字节拒绝；≤ 8 KB；base62 ≥ 10；内存限速 POST 10/min/IP、GET 60/min/IP → 429；TTL 90 天打开续期；`editToken` 哈希存储与撤销；独立 KV 绑定 | 本规格确认 |
| **刀 2b · App 导出 / 分享 / 撤销** | 纯函数生成分享 JSON（导出前剔除 `user-*`、去掉 `id` / `origin` / 时间戳）；「我的练习」列表 / 编辑器中的「分享」入口；调用创建接口、展示并复制短链；本机保存 `editToken` 以支持「撤销分享」 | 刀 2a 已部署（或本地 Worker 契约可用） |
| **刀 2c · App 短链预览与保存到 My Practices** | 解析分享链接参数 → GET → 客户端校验 → 预览面板 → 显式「保存到我的练习」为新条目；错误态（不存在 / 撤销 / 过期 / 429 / 校验失败）；权益锁定处理；en / ja 文案 | 刀 2b |

### 6.2 触碰文件边界（基于 `origin/develop` `9e1578821` 实查）

**预计新增（刀 2）：**

| 位置 | 用途 |
|---|---|
| `focus-tiger/cloud/src/routes/customRitualShare.ts` + `customRitualShare.test.ts` | 分享路由与契约单测（文件名为建议） |
| `focus-tiger/cloud/src/lib/customRitualShareKv.ts`（建议） | 独立 KV 读写、TTL 续期、`editToken` 哈希 |
| `focus-tiger/src/core/customRitual/customRitualSharePayload.js` + `.test.js`（建议） | 导出剔除 / 客户端校验纯函数 |
| `focus-tiger/src/core/customRitual/customRitualShareClient.js` + `.test.js`（建议） | 调用云端创建 / 读取 / 撤销（复用 `src/core/cloudApiClient.js` 的 `postCloudJson` / `getCloudApiBaseUrl`） |
| `focus-tiger/src/ui/customRitualSharePreviewUI.js` + `.test.js`（建议） | 预览与「保存到我的练习」 |

**预计修改（刀 2，最小改动）：**

| 文件 | 改动 |
|---|---|
| `focus-tiger/cloud/src/index.ts` | 登记分享路由 |
| `focus-tiger/cloud/wrangler.jsonc` | 新增独立 KV 绑定（部署配置，须单独确认） |
| `focus-tiger/src/ui/CustomRitualsLibraryPanelUI.js` | 列表 / 编辑器加「分享」入口与撤销入口 |
| `focus-tiger/src/ui/customRitualsLibraryIdleSurface.js` | 预览面板挂载与保存回调（该模块经 `src/ui/idleGrowthPanelMenuUi.js` 接入，不必改 `main.js`） |
| `focus-tiger/src/core/customRitual/customRitualStore.js` | 仅当需要「保存为新条目」的辅助函数时 |
| `focus-tiger/src/locales/slices/custom-rituals-library.json` | 分享 / 预览 / 撤销文案（en / ja；ja 不得夹汉语） |
| `focus-tiger/docs/PRIVACY_NOTICE.md` | 分享 KV 内容、TTL、撤销、限速 IP 仅内存（对齐 A1 §11 隐私口径） |
| `focus-tiger/docs/task-entries/custom-rituals.md` | 追加刀 2 进度 |

**刀 2 禁止触碰：**

- `focus-tiger/src/main.js`（不得增加行数，保持 ≤ 7655）。  
- `TASKS.md`、`ISSUE_LEDGER.md` 已有行、`TEST_TRACKER.md` 已有行。  
- `src/core/ritualRecipe/**`、`focus-tiger.ritual-recipe.v1`、`RITUAL_RECIPE_A1_SPEC.md`。  
- P0 审计与 P0 / P1 Brief 正文。  
- 375 / 390 窄屏样式；`marketing-site/`。  
- 现有 KV 绑定（tip / sanctuary / membership / practice-backup 等）。

### 6.3 验收清单（刀 2 完工时 · 本刀不声称已完成）

**Worker 契约单测（刀 2a）：**

- [ ] `POST` 合法载荷 → 返回 base62 ≥ 10 位 id 与 `editToken`；KV 中只存 `editToken` 哈希。  
- [ ] 载荷 > 8 KB → 拒绝；非 JSON / 错误 `kind` / 配方 `moments.*` 形状 / `shareVersion` 过高 → 拒绝。  
- [ ] `ambientSoundId` 为 `user-*` 或未知 id → 落库为 `null`（或按选定策略拒绝），GET 结果不含 `user-*`。  
- [ ] 含 `data:audio/` / `audioBytes` / `audioData` / `fileBytes` → 拒绝。  
- [ ] 未知字段被丢弃；`steps` > 12、非法 `kind` 按规则处理。  
- [ ] `GET` 不存在 / 已撤销 / 已过期 → 404 类响应；成功 GET 续期 90 天。  
- [ ] 撤销：正确 `editToken` 成功；错误 token 拒绝。  
- [ ] 限速：POST 第 11 次/分钟、GET 第 61 次/分钟 → 429；计数只在内存，不写 KV。

**客户端非 DEV 路径单测（刀 2b / 2c）：**

- [ ] 导出：`user-*` → `null`；输出不含 `id` / `origin` / 时间戳 / 任何音频字节；正式（非 DEV）路径同样生效，不依赖 DEV-only 钩子。  
- [ ] 客户端校验：服务端返回被篡改 / 含 `user-*` / 含音频字段 → 预览提示或拒绝，不写入。  
- [ ] 预览打开时 `focus-tiger.custom-rituals.v1` 不变；只有点击「保存到我的练习」才新增一条，已有条目与默认不变。  
- [ ] 取消 / 关闭预览 → 不写入。  
- [ ] 链接失效 / 撤销 / 过期 / 429 → 可见提示，不写入。  
- [ ] 未解锁 `ritual.custom.access` → 按现有锁定规则处理。  
- [ ] `main.js` 行数不增加；相关既有 `customRitual*` 单测不回归；`npm run docs:check` 全绿。

**Mac 宽屏 `/?product=1` 模拟点击验收点：**

- [ ] `1440×900` 与 `1280×800`：打开「我的练习」→ 选一条含本机 `user-*` 环境音的练习 → 点「分享」→ 出现短链与「本机上传的声音不会随分享发送」提示。  
- [ ] 复制短链，在新会话（新用户）打开 `/?product=1&practiceShare=<id>`（参数名以刀 2 定稿为准）→ 先出现预览，库中没有新增。  
- [ ] 点「保存到我的练习」→ 「我的练习」列表新增一条，步骤顺序一致，环境音为「无」或官方音；原有练习不变。  
- [ ] 分享者点「撤销分享」→ 再打开同一短链 → 显示已失效提示，不写入。  
- [ ] ja 界面分享 / 预览 / 撤销文案全日语。  
- [ ] 给出四维结论（bug / 体验 / UI 排版 / 是否可接受）；模拟测试不等于账本人工验收。

---

## 7. 本刀（刀 1）验收

- [x] 标明 T119、刀 1 / 刀 2；Relates to #628；相关切片 #649 / #650（不使用关闭类关键字）  
- [x] 承接 P0 审计 §7 的 P3；复用 A3 的短链、体积、限速、TTL、撤销与发布顺序  
- [x] 锁定音频硬边界、P4 后置、Mac 宽屏 + 新用户首包范围  
- [x] 锁定「先预览，再显式保存到我的练习」  
- [x] 给出刀 2 切片、真实路径的触碰边界与验收清单  
- [x] 只改本文件与 `task-entries/custom-rituals.md`；`npm run docs:check` 通过  
- [ ] PO 确认本规格后，另开 T119-刀 2 实现
