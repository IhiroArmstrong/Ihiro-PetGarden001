---
ledger: '首包韧性 · 自定义仪式分享/导入编解码与云端路由边界加固'
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/custom-ritual-share-codec-and-cloud-resilience

状态：**跟进中**（未标已验；未 push、未开 PR）。基线为开工时最新 `origin/develop` `e5e83e7d6`（派单时所写 `839f6e0d8` 之后 develop 已前进 8 个提交，均未触及本刀文件）。未改 `ISSUE_LEDGER.md` 已有行。纯 `cloud/` + `src/core/customRitual/` 代码与定向单测，未跑 Playwright。

## 审计范围
- 云端：`focus-tiger/cloud/src/routes/customRitualShare.ts`、`focus-tiger/cloud/src/lib/customRitualShareKv.ts`
- 前端纯 core：`customRitualShareClient.js`、`customRitualSharePayload.js`、`customRitualShareReceive.js`、`customRitualSchema.js`（`validateStepsForWrite`）
- 只读核对调用方：`CustomRitualsLibraryPanelUI.js` 与 `customRitualSharePreviewUI.js` 只用 `errorKind` 映射本地化文案；保存失败分支只比较 `CUSTOM_RITUAL_REJECT.LIBRARY_LIMIT`，不展示网络失败的 `reason`。

## 发现并修复的真实漏点
1. **云端 KV 故障裸抛**：POST `put`、GET/DELETE `read`、DELETE `delete` 在 KV 抛错时异常直接冒出 handler，Worker 变成裸 500，可能带内部错误文本。现统一捕获并返回受控 `503 share_unavailable`，响应不含内部信息。
2. **GET 刷新 TTL 失败拖垮读取**：记录已成功读出，但 `touchCustomRitualShareTtl` 的 `put` 抛错会让接收方拿不到分享。现 TTL 刷新改为尽力而为，失败仍返回分享内容。
3. **前端失败 `reason` 回显原始错误文本**：`createCustomRitualCloudShare` / `fetchCustomRitualCloudShare` / `revokeCustomRitualCloudShare` 失败时 `reason` 为 `String(err.message)`，会带出 `Failed to fetch`、`HTTP 502`、`The operation was aborted.` 或服务端 `detail`（可能含内部地址）。现 `reason` 统一为受控 `errorKind`（`network` / `rate_limited` / `not_found` / `token` / `invalid` / `unconfigured` / `generic`）。`errorKind`、`status`、返回结构不变。

## 已稳健、用单测锁定的现状
- 分享码/链接解析：空、纯空白、非字符串、过短/过长、超长粘贴、残缺 `practiceShare=`、畸形 URL 均返回 `empty` / `invalid`，不抛错。
- 载荷校验：0 步、非数组 steps、超过 12 步、非法 step、空 prompt、未来 shareVersion、非 en/ja locale 均受控拒绝；负数 / 0 / NaN / Infinity 时长回落为有限安全默认值；超长标题与 prompt 截断并去标签。
- `__proto__` / `constructor` / `prototype` 键被丢弃，`Object.prototype` 未被污染（前端与云端）。
- 云端畸形/空/非对象/超 8KB 请求体返回受控 400/413；无法解析的 KV 记录返回 404；存储记录中的额外字段与 `editTokenHash` 不外泄。
- 预览遇到空 / 204 / HTML / 畸形 / 损坏云端响应返回 `invalid`，且从不写本地仪式库；只有用户显式保存才新增一行，非法载荷保存不改动库。
- 已知保留行为：旧格式存储记录（如 ritual 只有 title）GET 仍返回 200，由既有 `customRitualShareMembershipWebhookEdge.test.ts` 锁定；App 端收到后会再次校验，损坏内容只会落到温和的 invalid 提示，不会写入本地库。因此本刀没有把这类记录改成 404。
- 超大但有限的时长/轮数：schema 不设上限，播放层已有轮数上限与间隔铃声跳跃保护，本刀不改。

## 新增测试
- `focus-tiger/src/core/customRitual/customRitualShareResilience.test.js`（12 条）
- `focus-tiger/cloud/src/routes/customRitualShareResilience.test.ts`

## 零冲突
未碰 `src/ui/**`、`focusCircle.ts`、`focusCircleWasHereKv.ts`、`desktop/**`、`scripts/**`、`main.js`、`en/ja/zh.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md` 及在架 `.gate.json` 已覆盖文件。
