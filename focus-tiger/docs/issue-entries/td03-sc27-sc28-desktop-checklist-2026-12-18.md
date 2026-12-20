# TD-03 · SC-27 / SC-28 Mac 桌面手工验收精简检查单

- **导出日期**：2026-12-20（原盘点日期：2026-12-18 20:30–20:40 UTC+8，Fixie-修复甲）
- **来源**：`/workspace/TD03-electron-and-bundle-audit.md` 第一部分（原第二部分为 2026-12-18 当晚待推 bundle 临时核验快照，已随后续合并过期，故入仓版仅保留可复用的 SC-27 / SC-28 真机手工验收检查单）
- **建议入仓路径**：`focus-tiger/docs/issue-entries/td03-sc27-sc28-desktop-checklist-2026-12-18.md`
- **性质**：只读盘点与真机验收清单，不代表任何条目已「已验」。

---

## 一、SC-27 + SC-28 Mac 桌面手工验收精简检查单

### 1.1 条数核对

| 场景 | 方案标注 | 实际逐条计数 | 结论 |
|---|---:|---:|---|
| SC-27 Electron 桌面壳 | 31 | 31 | 一致 |
| SC-28 桌面语音 / TTS | 20 | 20 | 一致 |
| 合计 | 51 | **51** | 无遗漏、无重复 |

- 来源：`/workspace/TD03-scenario-test-plan.md` 第 1245–1348 行。
- **行号口径提醒**：方案里的 `L` 行号对应 `origin/develop`（`ce764c9ad`）上的 `focus-tiger/docs/TEST_TRACKER.md`（1592 行），51 条的行号与该版本标题逐条比对全部吻合。主仓工作树当前在 `5b283dfe1`，其 TEST_TRACKER 只有 1586 行，**同一行号在工作树里指向别的条目**（例如工作树 L349 是「T115 站内消息跨设备云同步」）。Armstrong 对照时请以 origin/develop 版本或条目标题为准。

### 1.2 标记说明

- `[ ]` 待 Armstrong 在 Mac 上点；本单不代表任何一条已人工验收。
- 环境标签：
  - **DEV**：`npm run desktop:dev` 可直接验。
  - **受限-打包**：只在打包版 `.app` / `.dmg`、Developer ID 签名或公证后才能验，`desktop:dev` 下不要空等。
  - **受限-外部**：需真实付款、Cloud Worker 密钥、iPhone 真机、特定内存机型或已下载的 5GB 模型等外部条件。
  - **Web 可见**：方案标为 W/M，Web `/?product=1` 也能看到，桌面顺手复看即可。
- 启动：`cd <仓库>/focus-tiger && npm run desktop:dev`，窗口拉到约 1440×900，地址保持产品壳 `?product=1`。完全退出请用托盘菜单「退出」（关红灯只是收到托盘）。

### 1.3 操作路线总览（预计约 20 分钟，不含受限项）

| 步骤 | 模块 | 预计 | 覆盖条数 |
|---|---|---:|---:|
| 0 | 启动前：文档与食谱抽查 | 1 分钟 | 1 |
| 1 | 启动、品牌名、字体、preload 桥、端侧陪伴说明 | 2 分钟 | 4 |
| 2 | 窗口、快捷键、右键菜单、PiP、夜间降亮度、宽屏面板 | 3 分钟 | 9 |
| 3 | 托盘、悬浮陪伴、托盘收起 ≠ 走神 | 3 分钟（含 >60 秒等待） | 3 |
| 4 | 深链协议分发 | 1.5 分钟 | 3 |
| 5 | 端侧陪伴 L0/L1 与模型库复用 | 2 分钟 | 3 |
| 6 | 自动更新 DEV 假通路 | 1 分钟 | 1 |
| 7 | 语音播报 / 系统 TTS | 2.5 分钟 | 6 |
| 8 | Speak to type 语音输入 | 3 分钟 | 7 |
| 9 | 语音指令、Arrival / Reflection 听写、收尾 | 3 分钟 | 6 |
| 受限 | 打包 / 签名 / 真实更新 / 付款 / Worker / iPhone / 低配机型 | 另约，不计入 20 分钟 | 8 |
| | **合计** | | **51** |

### 步骤 0 · 启动前文档抽查（约 1 分钟）

- [ ] **L402** T103 Shortcuts 仓库食谱 · **DEV（纯文档）**：打开 `focus-tiger/docs/user-guides/shortcuts-cookbook.en.md`，抽一页对照 URL。预期：桌面深链写作 `focus-tiger://app/?product=1&start=sit&min=5`，Web 写法为 `?product=1&start=sit&min=5`，与现网深链一致。不代表 App 内 Help 已上线。

### 步骤 1 · 启动、品牌名、字体、preload 桥（约 2 分钟）

1. 运行 `npm run desktop:dev`，等主窗出现。
2. 看 Dock 图标名、顶部菜单栏第一项、菜单「关于」、托盘图标悬停提示。
3. 打开 ⋯、Language、Support、HUD 看无衬线字体。
4. 点 ⋯，看 Practice & moments 最末行；可在 DevTools Console 贴 `({ isDesktop: Boolean(window.desktopShell?.isDesktop), hasCompanion: Boolean(window.desktopShell?.companion) })`。
5. 点 **?** 打开简介卡；再点右上 Support Yin 看模态底部。

- [ ] **L564** T87-B 桌面安装包显示名 Samatia · **DEV**（打包版再看一眼更稳）：Dock / 菜单栏 / 关于窗 / 托盘悬停均为 **Samatia**；切日语也不变成片假名产品名。
- [ ] **L621** 电脑版系统字体（T40） · **DEV**：桌面壳 ⋯ / Language / Support / HUD 的无衬线为系统字体（不是 Nunito 圆体）；衬线金句卡不变。
- [ ] **L1202** Electron preload CJS（桌面壳桥） · **DEV**：⋯ → Practice & moments 最末行见 **Confide to Yin**；Console 两个值均为 `true`，无 `Unable to load preload script` / `Cannot use import statement outside a module`；关 ⋯ 再开该行仍在。
- [ ] **L1371** 桌面端侧陪伴 · 低配内存说明 · **DEV**：? 简介卡 wellness 下与 Support 模态底部均见 on-device companion 内存说明（EN：8 GB RAM or less · Mac and Windows）；关卡再开仍在。

### 步骤 2 · 窗口、快捷键、右键、PiP、夜间与宽屏面板（约 3 分钟）

1. ⋯ → Preferences → 窗口：点「适中陪伴窗」，再点一次；点「全屏静坐」，用 Esc 或绿钮退出。
2. 托盘勾「始终在最前」，切到别的 App 看窗口是否浮在上面；再取消。打开倾诉，看倾诉卡位置。
3. Idle 按空格；Focusing 中按空格暂停/继续；在输入框里按空格。按 ⌘+E 打开倾诉。
4. Idle 按 ⌘+,，关闭后再按一次。
5. 把 App 切到后台或收到托盘，按 ⌘+⌃+⇧+S；再到 Preferences → Sit shortcut 试改键。
6. Idle 在阿寅旁空白处右键；Esc 关闭后再右键；在按钮 / 三球 / 问号上右键。
7. Sit → Focusing，看是否出现 Float Yin · experimental；底部 Fullscreen companion 进出一次。
8. 地址加 `&nightDim=1` 看场景亮度，再改 `&nightDim=0`。
9. Idle 打开 Help Center，看面板位置。

- [ ] **L622** T43 适中陪伴窗 + 全屏静坐 · **DEV**：适中陪伴窗 0–1 秒内变成约 420 宽、靠右下，再点回普通窗；全屏静坐进系统全屏且红绿灯仍在，Esc / 绿钮可退。
- [ ] **L627** T41 窗口置顶 + 倾诉贴边 · **DEV**：托盘「始终在最前」默认关，勾上后浮在其它软件上；Preferences → Keep in front 为同一开关；宽屏倾诉卡靠右，不挡阿寅脸。
- [ ] **L623** T44 空格 / ⌘+E / 系统通知 · **DEV**：Idle 空格等同 Sit；Focusing 空格暂停/继续；输入框内仍输入空格；⌘+E 打开倾诉。坐满时窗口收到托盘应出系统通知（可与步骤 3 合并观察，需等一场坐满，建议 `&sessionMinutes=1`）。
- [ ] **L995** macOS ⌘+, 打开 Preferences · **DEV**：0–1 秒内弹出与 ⋯ → Preferences 分组首项相同的面板；关闭后再按一致。托盘隐藏后按 ⌘+, 窗口恢复并打开同一面板（可放步骤 3）。
- [ ] **L404** T101 全局开坐快捷键 · **DEV**：后台 / 托盘时按 ⌘+⌃+⇧+S，0–1 秒内开始一场 5 分钟同坐；忙时轻提示；改键时 Control+Option 与 Control+Shift+Y 须被拒绝。
- [ ] **L1186** Electron Idle 空白右键菜单 · **DEV**：空白处右键 0–1 秒内出现与 ⋯ 同族的右侧 sheet `#ft-wide-more-menu`；Esc / 点遮罩关闭后可再开；按钮处右键不误开。窗口缩到 ≤479 时右键应出上滑抽屉（可选）。
- [ ] **L1184** Float Yin · Electron PiP 探针 · **DEV**：Electron Focusing 中**不得**出现可点但无反应的 Float Yin · experimental；若误显且点失败，应有中置 `IMMERSIVE_PIP_UNAVAILABLE` 短句。
- [ ] **L1265** Immersive Presence / 全屏陪伴 + Document PiP 探针 · **DEV + Web 可见**：Focusing 底部 Fullscreen companion → 次要 chrome 隐退、计时更醒目、Rise / mute 仍在；Leave 或 Esc 退出；Rise 后入口消失。PiP 部分以 Chrome 为准。
- [ ] **L1264** Idle Document PiP 陪伴浮窗（实验原型） · **Web 可见（Chrome / Edge）**：Idle 热力图簇旁画中画小圆钮；Electron 内若不支持应不出现且无报错。Safari 不出现入口。
- [ ] **L624** T48 夜间略降亮度 · **Web 可见**：`nightDim=1` 时海报 / canvas / 精灵略暗，HUD / 玻璃卡 / Support 三卡亮度不变；`nightDim=0` 恢复。
- [ ] **L628** T42 宽屏次级面板不盖脸 · **Web 可见**：宽屏 Help Center 靠右，不挡阿寅脸；Support 付款大卡仍居中。

### 步骤 3 · 托盘、悬浮陪伴、托盘收起 ≠ 走神（约 3 分钟，含 >60 秒等待）

1. 看托盘菜单初始勾选状态。
2. 勾「显示悬浮陪伴」→ 右侧把手悬停滑出老虎 → 点标记。
3. 勾「全屏时隐藏」，把 Safari / Chrome 切到原生全屏，再退出全屏；最后关掉显示。
4. 开始一场较长的 Here & Now 会话，点红灯把主窗收到托盘，停留 **>60 秒**，再从托盘打开。
5. 对照：窗口可见时切到别的 App >60 秒再回来。
6. 点红灯确认 App 不退出；最后托盘菜单「退出」才退出。

- [ ] **L642** Mac 原生悬浮陪伴（托盘开关） · **DEV**：冷启动「显示悬浮陪伴」未勾、「全屏时隐藏」已勾；勾显示后 1 秒内右侧出现把手；点标记主窗前置且不抢输入焦点；浏览器原生全屏时标记**须消失**，退出全屏再出现；关显示标记立刻没。（账本记录过阶段 1 全屏标记仍在的问题，重点看这一下。）
- [ ] **L1519** 场景 AB · Electron 托盘收起 ≠ 走神 · **DEV**：托盘停留 >60 秒再打开，**不得**出现 Re-focus toast / `nod-bow`，计时与氛围乐继续；窗口可见时切走 >60 秒回来仍走场景 B；Rise 后再开一场重复一致。
- [ ] **L1518** Electron 步骤 A · 无托盘窗口（Mac 壳） · **DEV**：当前已是步骤 B——有托盘，关红灯只 hide 不 quit；本行另含 Checkout / OTP / 备份（P0-1/3），Checkout 部分见受限项 L1095。

### 步骤 4 · 深链协议分发（约 1.5 分钟）

1. 壳开着时，在终端执行 `open "focus-tiger://app/?product=1&start=sit&min=5"`（`desktop:dev` 若未注册协议，此项可能只能在安装版验证，届时记为受限-打包）。
2. 再试非法 `start`，例如 `focus-tiger://app/?product=1&start=hack`。
3. 在 Web 浏览器打开 `/?product=1&start=sit&min=5&flowerWelcome=0` 对照。

- [ ] **L525** 深链 C 刀 Electron 协议分发 · **DEV（协议已注册时）/ 否则受限-打包**：进壳后查询参数仍在；结账回跳 `pro_session` / `art_session` 仍走结账、不抢开坐；非法 `start` 不当结账；壳已开着时再点同一协议不冲掉结账确认路径。
- [ ] **L526** 深链 Web Sit 接线（B 刀） · **Web 可见**：已过冷启动四选时，1 秒内出现到达，与点 Sit 同类；`start=hack` 不开练并提示链接用不上；倾诉或付款开着时贴合法链不开坐并提示正忙。
- [ ] **L521** 深链 Health 记入钮 · **受限-外部（iPhone / iPad 真机）**：仅 iOS / iPadOS 反思 wisdom 面出现记入钮，Mac 桌面看不到，需 PO iPhone 真机 + 已装快捷指令食谱。Mac 上最多确认 Preferences 默认关、⋯ 可开启「记入健康（快捷指令）」。

### 步骤 5 · 端侧陪伴与模型库（约 2 分钟）

1. 完全退出 Electron（托盘隐藏不算），确认 `~/Library/Application Support/Focus Tiger/companion-l0/Gemma-4-E4B-it-Q4_K_M.gguf` 是否存在且约 5.0GB。
2. 重开 `desktop:dev`，宽屏 ⋯ → Confide to Yin，观察状态文案。
3. 模型 ready 前发一句对不上知识库的话。

- [ ] **L1370** 桌面端侧陪伴 · L1 宽屏面板 · **DEV**：⋯ → Confide to Yin 0–1 秒内玻璃卡淡入，状态行显示准备 / 下载 / 加载；下载中 Share 仍有检索短句；Sit → Focusing 关卡并卸载；Rise 后 ⋯ 仍有该行。
- [ ] **L983** 开发壳复用已装好的 Gemma GGUF · **DEV（需本机已有模型）**：已有模型时应见「読み込んでいます…」，**不得**再出现「ダウンロードしています…」+ 慢绿条。本机没有该模型时记为受限-外部，不要等下载。
- [ ] **L967** Confide 与探针共用 GGUF 目录 · **DEV（需本机已有模型）**：同上，已有模型时不得再出现下载进度条；ready 前发问应立刻得到茶句。
- [ ] **L1369** 桌面端侧陪伴 · L0 机型探针 · 见受限项（实验室探针）。

### 步骤 6 · 自动更新 DEV 假通路（约 1 分钟）

1. 地址改为 `?product=1&forceDesktopUpdate=1`，看 Idle 左下更新芯片，点一下。
2. 开始一场 Focusing，看芯片是否隐藏，Rise 后再看。

- [ ] **L994** Electron 官网 DMG 自动更新器 MVP · **DEV 只验假通路**：芯片点击后 0–1 秒内「Downloading…」→「Restart to install」，不整页 reload；Focus / Arrival / Reflection 中芯片隐藏，Rise 后恢复。**受限-打包**：真实 DMG 更新源、失败态 Retry / Not now、公证彩排需发布周的打包版，`desktop:dev` 下不要等真实更新。

### 步骤 7 · 语音播报 / 系统 TTS（约 2.5 分钟，SC-28）

1. ⋯ → Voice announcements，看默认状态与卡片样式，打开开关。
2. 用 `?product=1&sessionMinutes=1` 坐满一场，听结束句；关开关再坐满一次。
3. 打开 Confide 发一句，听回复朗读；切日语再发一句。
4. 连续发两条倾诉。
5. 做一次 Feel the ground / Look around 落地练习；点 Just looking around。

- [ ] **L801** 语音播报卡改用暖米玻璃 · **DEV**：右下角卡片为暖米半透明玻璃、深色字，不是近乎不透明深底；开关默认关，打开 0–1 秒内见 On，Close 可关。
- [ ] **L858** System TTS Slice 1 全局语音开关 + 专注结束播报 · **DEV**：默认 Off；达标结束听到短句（英 Joelle / 日 Otoya）；关开关后静默；Confide 回复朗读不受此开关影响。
- [ ] **L786** 练习引导语音 + Just looking around · **DEV**：落地练习每句弹出时念出，环境音乐仍在；关开关后静默；呼吸 / 仪式结束念结束句；Just looking around 后寅左顾右盼再回坐姿。
- [ ] **L873** Confide TTS V1 回复随文字朗读 · **DEV**：回复文字出现后 0–1 秒内开始朗读；英文 Joelle、日文 Otoya；危机转介只出文字不朗读；关 Confide 或发新句可打断上一句。
- [ ] **L776** 恢复默认语速 · **DEV**：朗读接近系统默认语速，不再刻意放慢；日语 Otoya 对照一句。
- [ ] **L840** 朗读收口（新回复打断旧的、两声源不同时响、保存失败提示） · **DEV**：倾诉连发两条只听到第二条，不叠念；专注结束播报与倾诉朗读不同时响；正常保存时状态行不显示失败句。（保存失败文案账本注明待 PO 点头。）

### 步骤 8 · Speak to type 语音输入（约 3 分钟，SC-28）

1. Confide → 🎙 Speak to type，首次按系统提示允许麦克风。观察音量条。
2. 说 `I feel tired` → Stop。
3. 点 Speak again，说 `What are you doing.`。
4. 说含 Yin 的句子，如 `I miss Yin`；再说 `I am in the garden`。
5. 连续说一段明显超过 280 字的话。
6. 若出现空转写，读红字括号里的诊断。

- [ ] **L862** 听写音量条跟随真实麦克风 · **DEV**：0–1 秒内见 Listening…、Stop 与三条棕色短条；不说话时贴底不乱跳，说话升高、安静落下；Stop 后条子消失。
- [ ] **L877** 本机 STT 运行循环 · **DEV**：Stop 后字应进框，不必等满 6 秒红字。
- [ ] **L699** Confide Stop 自动发送 · **DEV**：Stop 后 0–1 秒内见 Thinking / 回复，不必再点 Share 或回车；空转写仍红字、不发送。
- [ ] **L879** Speak again 去重 + 清空 + 间距 · **DEV**：首句在框内只出现一遍；Speak again 后旧字清空只留新句；🎙 与输入框之间有明显间距。
- [ ] **L701** 产品词表（Yin 不是 Ian） · **DEV**：含 Yin 的句子转写为 **Yin**，不停在 Ian / Ean / Iain；`in the garden` 的 in 不被改成 Yin。
- [ ] **L878** 前缀收缩仍显示截断提示 · **DEV**：超长听写只回后半段时，框内仍保留较早长稿开头并出琥珀色截断提示；短句不出现提示。
- [ ] **L876** 空转写显示采集诊断 · **DEV（仅在空转写时触发）**：红字保留 `No speech was heard` 并带 `buffers=` / `peak=` / `Hz`；正常出字时本条只记「未触发空转写」，不要为造失败反复试。

### 步骤 9 · 语音指令、Arrival / Reflection 听写、收尾（约 3 分钟，SC-28）

1. 英语界面 Sit → Arrival → Companion，到时长面板，看标题行右侧 🎙。
2. 点 🎙 说 `Start a 25-minute focus` → Stop，出现 Undo 条后点 Undo。
3. 再说 `Start focusing` → Stop，看追问 chip；分别试 25 / 50 / Open-ended（每次 Undo 回来）。
4. 开表后看 Rise 旁 🎙，说 `I'm done`；另一次说 `Stop`。
5. 语音开表后 Undo 条约 5 秒内点 Undo；条消失后点旁边按钮。微仪式中点 Leave。
6. Confide 说或输入 `Hi Yin, please backup`，约 10 秒内说 Yes。
7. Confide 依次发四句：「观察翼是什么」「怎么开始坐」「今天想去骑车」「有点烦」。
8. Arrival → Choose → Write your own，看输入框下 🎙；坐完后 Reflection 三问看 🎙。
9. 托盘菜单「退出」结束。

- [ ] **L860** 时长面板标题行麦克风 · **DEV**：标题同一排右侧见 🎙；`Start a 25-minute focus` 后 0–1 秒内进入 Focusing 并出现约 5 秒 Undo 条；`Start focusing` 出红字追问、不开表。
- [ ] **L861** 追问时长 chip · **DEV**：`Start focusing` 后 0–1 秒内出现「How long would you like to focus?」+ 25 min / 50 min / Open-ended，不开表；点 chip 后进入对应时长；说 `Stop` 红字拒绝、无 chip。
- [ ] **L846** 说 I'm done = Rise · **DEV**：Rise 旁 🎙，说 `I'm done` / `End focus` / `Rise` 后与点 Rise 相同；说 `Stop` / `Cancel` 红字、本场继续。
- [ ] **L863** 隐藏撤销条不挡旁边点击 · **DEV**：微仪式点 Leave 0–1 秒内关闭；Undo 显示期间可点；消失后旁边按钮能点到。
- [ ] **L653** T10 Yin 语音指令入口 · **DEV**：`Hi Yin, please backup` 复述后出现确认听 Yes/Cancel 与音量条约 10 秒；Yes / OK 后下载备份；`Hi Ian, please backup` 仍当倾诉。
- [ ] **L777** Confide Electron 四门手测 · **DEV**：四句回放分别得到「Yin doesn't keep a manual…」、知识库短答「Tap Sit with Yin…」、「A desire to ride a bike.」、「a feeling of irritation.」一类回应，与 2026-10-12 记录对照。
- [ ] **L886** Voice Input Slice 2 · Arrival 自写意图 + Reflection 三问 · **DEV**：`#arrival-choose-typed-input` 下与 Reflection 每题输入框下见 🎙 Speak to type，听写进框后确认；拒绝麦克风时框旁可见失败；Q1 → Q2 麦重置。

### 受限项 · 不在 `desktop:dev` 20 分钟路线内（共 8 条）

- [ ] **L484** Developer ID 正式签名 + 硬化运行时后模型库加载 · **受限-打包**：需 `npm run desktop:prep-sign-notarize-staple`、Developer ID 证书与公证密钥。
- [ ] **L490** 打包后的真界面壳加载本机模型库 · **受限-打包**：需打包出的 `Samatia.app`；Node 模式通过不等于安装包通过。
- [ ] **L994**（真实更新部分） · **受限-打包**：见步骤 6，DEV 假通路可先验。
- [ ] **L1095** Support 结账回本壳 · **受限-外部**：需在系统浏览器走 Stripe 付款；付完浏览器只应见桥页，不停在 Vite 产品壳，回 Electron 后 Support 卡淡化 Unlocked。不做真实付款就不要点 Checkout 走到付款。
- [ ] **L349** T117 SYSTEM-MAINT 密钥发布 + 收件箱置顶 · **受限-外部**：类型为单测 + 文档，需 Worker 部署与 `wrangler secret put SYSTEM_MAINT_PUBLISH_SECRET` 后 curl 验收，不是桌面点击项。
- [ ] **L521** 深链 Health 记入钮 · **受限-外部（iPhone 真机）**。
- [ ] **L1369** L0 机型探针 · **受限-外部**：实验室探针，不是产品功能；账本记 M5 16GB 已跑、M1 8GB 未测且 2026-08-19 用户书面豁免。
- [ ] **L525** 仅当 `desktop:dev` 未注册 `focus-tiger://` 协议时转为受限-打包。

### 1.4 覆盖回查（51 条）

- SC-27（31）：L349、L402、L404、L484、L490、L521、L525、L526、L564、L621、L622、L623、L624、L627、L628、L642、L967、L983、L994、L995、L1095、L1184、L1186、L1202、L1264、L1265、L1369、L1370、L1371、L1518、L1519。
- SC-28（20）：L653、L699、L701、L776、L777、L786、L801、L840、L846、L858、L860、L861、L862、L863、L873、L876、L877、L878、L879、L886。
- 逐条只出现一次（L994、L521、L525 在步骤中写操作、在受限项中补条件，计数只算一次）。

