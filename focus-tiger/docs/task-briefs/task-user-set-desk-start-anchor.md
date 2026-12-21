# Task Brief · T70 用户自设开桌锚点（含早餐善意）（B 类）

> **状态**：**已拍板并落地**（2026-12-21 Armstrong 正式拍板 §2 默认方案，已实现核心模块、UI 与定向单测）。  
> **代号**：**T70**（对应特性 **F-166**）。  
> **类**：**B 类**（用户可见设置 + 到点开口）。  
> **依赖**：**T61** 已合（形状先例）。  
> **不是**：**T61** 收工。不是体重/用药/饮食仪表盘。不是 Yin 猜「你没吃饭」。  
> **原则**：[`PRINCIPLES.md`](../PRINCIPLES.md)「人机共修目标」。盘点 [`desk-habit-literature-inventory.md`](../desk-habit-literature-inventory.md)。

## 0. 大白话

用户自己说「我大概几点开始伏案 / 我想这时候先坐一下，也可以顺口问早餐」。Yin 只陪这个钟。到点轻轻问；可以关、可以拒绝、拒绝后不追问。和深夜「我也休息，你也可以」、收工钟是同一类善意，不是健康监测。

## 1. 已锁边界

1. **新存储键**只存用户设的开桌 `{ hour, minute }`（可空 = 关）。**禁止**写入 `reminder-preference` 或 `work-end-preference`。
2. **开桌邀请**登记为 **T57** 邀请族新种类（`INVITE_OUTCOME_KINDS.DESK_START = 'desk-start'`），受 **T58** 暂停。
3. **专注/反思进行中让位**；**每日至多一次**。
4. **文案可含早餐善意**（吃了没、要不要先坐）。无此用户目标时，**禁止**说「你长期没吃」。
5. 禁止体重、用药、饮食质量仪表盘。禁止环境光日程灯。

## 2. 已拍板方案（2026-12-21）

1. **设置入口**：偏好中心 `preferencesCenterCatalog.js` 的 `01 · Your Experience` 分组，紧接 `work-end`（收工时间）之后新增独立行 `desk-start`（独立面板：勾选框 + 时间输入 + 保存按钮，不写入也不混用 `work-end-preference`）。
2. **三语文案**（切片 `focus-tiger/src/locales/slices/desk-start.json`；早餐善意与先坐合为一句，随开桌时间总开关一起开关）：
   - 标题：en `Start-of-day time` / zh `开桌时间` / ja `はじめる時間`
   - 勾选：en `Ask me gently at my start-of-day time` / zh `到我设的开桌时间时轻轻问我` / ja `決めた時間にそっと声をかける`
   - 副文案：en `A gentle question at the time you choose. You can always say no.` / zh `只在你自己定的时间轻轻问一句，不想坐也没关系。` / ja `自分で決めた時間に、そっと聞くだけ。断っても大丈夫です。`
   - 到点邀请：
     - en: `You said you'd start around {{target}}. It's {{now}}. Sit for a moment first, if you like — breakfast can come along too.`
     - zh: `你说大约 {{target}} 开始。现在 {{now}}。想的话，先坐一会儿，早饭也可以慢慢来。`
     - ja: `{{target}} ごろに始める、と決めていました。今は {{now}}。よければ、先に少し座りませんか。朝ごはんも、そのあとで大丈夫です。`
   - 按钮沿用 T61：en `Yes / Not now`、zh `好 / 先不用`、ja `はい / 今はしない`。
3. **DOM 锚点、存储键与重置名单（对齐 T61）**：
   - DOM id：`#desk-start-preference-panel`、`#desk-start-preference-enabled`、`#desk-start-preference-time`、`#desk-start-preference-confirm`、`#desk-start-preference-title`、`#desk-start-preference-daily-blurb`、`#desk-start-preference-saved`；菜单 `data-testid="idle-desk-start"`；邀请条 `data-testid="desk-start-invite"` / `-prompt` / `-yes` / `-dismiss`。
   - 存储键：`focus-tiger.desk-start-preference.v1`、`focus-tiger.desk-start-invite-day.v1`（已同步登记至 `localStateKeys.js`、`localBackupStorageRegistry.js` 的 `LOCAL_BACKUP_RESET_ONLY_KEYS` 与 `docs/SHARED_RESOURCES.md`）。
   - 已接入 `e2e/helpers/product-shell.js`（`'desk-start'` 映射）与 `src/core/preferenceSheetEmbed.js`。

## 3. 非目标

- 不改深夜披毯 / 0–6 免责 / 早晨一起醒现网句（可并存）。
- 不进 T54 研究分享。
- 不做成水瓶宠物或健康分。
