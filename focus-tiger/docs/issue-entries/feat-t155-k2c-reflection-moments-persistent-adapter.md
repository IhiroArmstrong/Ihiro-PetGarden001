---
ledger: T155-K2c Confide · 反思片刻本机持久化适配器
kind: progress
status: 跟进中
updated: 2026-12-29
---

# T155-K2c 反思片刻本机持久化适配器（2026-12-29，Asia/Shanghai）

分支 feat/t155-k2c-reflection-moments-persistent-adapter，基线 origin/develop @ 26e2d94e81bbfccef546d293edd6cc921eba1563。未标已验，待人工验收。不改 ISSUE_LEDGER.md。

## 原始需求对照

需求原文：「新增一个持久化适配器，接口与现有 createMemoryReflectionCompanionAdapter() 一致：read()、write()、clear()。」「必须原样保留 moments 和 nextMomentSeq。」「只保存用户确认过的片刻字段，不保存倾诉原文、阿寅回复或对话上下文。危机内容不写入。」

## 实现

- 新增 focus-tiger/src/core/reflectionCompanion/reflectionCompanionPersistentAdapter.js，导出 createPersistentReflectionCompanionAdapter({ storage })。默认使用 localStorage，可注入存储。
- 已确认片刻的字段值和 nextMomentSeq 原样保留。只对单独取出的观察数据应用现有规范化规则，不把整个状态交给 normalizeReflectionCompanionState()。
- 现有模式观察功能写入时会省略 moments 和 nextMomentSeq；遇到这种写入，持久化适配器保留已存的片刻。显式写入 moments: [] 可删除全部片刻，clear() 删除整个键。
- 损坏或无法读取的数据返回空状态。写入或清空失败时抛出通用错误，不暴露底层错误，避免界面把未保存的内容显示为已保存。

## 存储键与备份

- 新键 focus-tiger.reflection-moments.v1 已登记到 localStateKeys.js、localStateKeys.test.js 和 localBackupStorageRegistry.js，一键重置会清除。
- 用户主动导出的本机备份文件包含此键；云端备份白名单不变，不上传此键。导出和恢复时都会再次过滤隐私字段与危机内容。
- 备份格式仍为 v12。恢复没有此键的旧备份时，保留当前设备上的反思片刻。

## 隐私

- 只保存用户明确确认的片刻，按字段白名单保存。未确认、待处理或已拒绝的片刻不保存。
- 丢弃倾诉原文、阿寅回复、对话上下文，以及片刻附带的其他字段。
- 写入和读取都使用现有 checkReflectionCompanionCrisis（基于 isInnerMirrorCrisis）。危机文字、危机标记、危机路由，以及检查异常或非布尔结果，都会阻止该条内容保存或返回。
- 模式观察沿用现有规则，包含待确认观察及其证据；命中危机的观察不保存。

## 验证

- Node v24.24.0 与 v20.20.2 定向单测：各 135/135 通过，其中新增单测 14 项。
- 覆盖重新加载后读回、损坏数据、观察规范化不丢片刻、隐私过滤、危机过滤和本机备份恢复。

## 边界与后续

- 本刀没有接入 Confide，也没有修改待推 T155-K2b 的文件。
- 后续接入时注入 createPersistentReflectionCompanionAdapter()，并更新 Confide 中「只保留到退出或刷新」的提示文案。T155-K2b 内存中已有的片刻如需迁移，由后续接入步骤显式处理。
