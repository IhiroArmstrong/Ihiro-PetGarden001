---
id: custom-rituals
kind: feature
status: P3 刀 2c App 短链预览与保存（待合）
updated: 2026-12-20
---

自定义练习（My Practices）P0 只读审计。Brief [`task-custom-rituals-p0-audit.md`](../task-briefs/task-custom-rituals-p0-audit.md)。对照 [`custom-rituals-p0-audit.md`](../custom-rituals-p0-audit.md)。任务线 #628。与坐的配方分界见 [`RITUAL_RECIPE_A1_SPEC.md`](../RITUAL_RECIPE_A1_SPEC.md)。本刀只文档；P1 待 §I 点头。

P1a 存储与校验已实现，待合并；界面、执行和计入尚未开始。

P1b 菜单、列表、编辑器和箭头排序已实现，待合并；执行和计入尚未开始。

P1c 步骤编排和按序执行已实现，待合并；完成计入尚未开始。开练期间首页开始区须真正隐藏，播放条用玻璃卡层级令牌，避免挡住离开 / 继续。

P1d 完成计入与练习分钟规则已实现，待合并；备份与起步模板尚未开始。

P1e 备份白名单与三条精简起步模板已实现，待合并；叠层源登记与 e2e 锚点尚未开始。缺 user-* 静音接到真实 `listMeta`；列表标题独占一行，起步模板标题只读。

P1f 叠层源登记与 e2e 产品锚点已实现，待合并。

T119-刀 1（P3 轻量配置分享）规格与边界已写入 Brief [`task-custom-rituals-p3-share.md`](../task-briefs/task-custom-rituals-p3-share.md)（2026-12-20，纯文档）。Relates to #628；相关切片 #649 / #650。承接 P0 审计 §7 预留的 P3「模板分享（配置、不带音频）」，复用 [`RITUAL_RECIPE_A1_SPEC.md`](../RITUAL_RECIPE_A1_SPEC.md) §8 A3 机制：短链 base62 ≥ 10 位、载荷 ≤ 8 KB、POST 10/min/IP 与 GET 60/min/IP 纯内存限速（不写 KV、不记埋点）、TTL 90 天打开续期、`editToken` 撤销、先 Worker 白名单再 App；接收端先预览，再显式保存到「我的练习」，不覆盖当前默认、不静默写入。硬边界：只分享步骤与官方设置 JSON，本机 `user-*` 音频由客户端导出前剔除、Worker 白名单兜底剥离/拒绝，绝不传音频字节；公开广场、社区发现与内容审核留到 P4；首包只做 Mac 宽屏（`1440×900` / `1280×800`）与新用户。后续入口：T119-刀 2（Worker + App 实现），按 Brief §6 拆为 2a Worker 白名单接口 → 2b App 导出 / 分享 / 撤销 → 2c App 短链预览与保存到 My Practices；刀 2 不增加 `main.js` 行数，待 PO 确认本规格后开工。

T119-刀 2a（2026-12-20）：Worker 白名单接口已合入 PR #2317。独立 KV `CUSTOM_RITUAL_SHARE_KV`；`POST` / `GET` / `DELETE` `/api/custom-ritual-shares`；≤ 8 KB；`kind: custom-ritual-share` + `shareVersion: 1`；步骤仅 breath|silence|bell|prompt；`user-*` / 未知 `ambientSoundId` 剥离为 `null`；拒绝配方 `moments.*` 与音频字节；base62 ≥ 10；`editToken` 只存哈希；TTL 90 天 GET 续期；内存限速 POST 10/min/IP、GET 60/min/IP。Relates to #628。

T119-刀 2b（2026-12-20）：App 端导出 / 分享 / 撤销已合入 PR #2327。纯函数 `customRitualSharePayload` 按 Brief §2.2 生成 JSON，导出前用 `isUserAmbientTrackId` 把 `user-*` 置 `null` 并剥离 `id` / `origin` / 时间戳 / 音频字节；客户端校验供 2c 预览复用，正式路径不依赖 DEV 钩子。客户端 `customRitualShareClient` 走 `postCloudJson` 对齐 `POST` / `DELETE /api/custom-ritual-shares`，本机保存 `shareId` + `editToken`；「我的练习」列表与编辑器有分享、复制短链（`practiceShare=`）、撤销入口，以及本机环境音提示与 429 / 网络失败文案。Relates to #628。

T119-刀 2c（2026-12-20）：App 短链预览、保存到我的练习、粘贴短链/分享码导入与 Mac Electron 桌面壳打通已实现，尚未合入。`fetchCustomRitualCloudShare` 走正式 `GET /api/custom-ritual-shares/:id`（无 body）；桌面壳对匹配路径放行 GET；`focus-tiger://app/?practiceShare=` 分类为 `practiceShare` 并与练习深链同路由转发到渲染端 `ft-practice-deep-link`。预览不落盘，只有点「保存到我的练习」才 `createCustomRitual` 新条目；库满 / 404 / 429 / 校验失败给可读提示。不改 `src/main.js`。Relates to #628。
