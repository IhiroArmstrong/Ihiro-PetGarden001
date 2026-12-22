# test/renderer-storage-and-backup-import-edge-guard — 渲染端本机存储损坏/配额满容错与备份导入边界审计补测

- 基线：`origin/develop` `205b6b402185de4bc7904bd6f462a64d5b3ac591`
- 执行：Fixie-修复甲（Grokie 派单）
- 状态：代码 + 离线单测已完成，待推 bundle；**未标已验**，不替 Armstrong 拍板。
- 未改：`ISSUE_LEDGER.md`、`TEST_TRACKER.md`、`src/main.js`、任何 locale 文件、任何既有测试文件。
- 零冲突：先只读盘点 `/workspace/next-batch-bundles/` 全部待推 bundle 及 Wave A tar 内 7 个 bundle 的改动文件（共 186 个），本刀改动与之零交集。

## 审计模块与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/practiceBackup/practiceBackupLocalIo.js` | 基本稳健。截断 JSON → `invalid_json`；`null`/`123`/`"str"` → `not_object`；`[]` → `missing_version`；版本 0 / 负数 / 小数 → `no_migration_*`；`NaN` → `schema`；`Infinity` / 未来版本 → `version_too_new`；`stores` 为数组或 null、`savedAt` 为空均被拒。原子导入：无 storage → `no_storage`；storage 全抛 SecurityError → 返回 `ok:false`；按容量模拟 QuotaExceeded 在中途失败时回滚后原数据逐字节保留。计数 / 导出辅助函数在损坏 JSON、SecurityError、null storage 下不抛。观察项见下。 |
| `src/core/practiceBackup/practiceBackupSnapshot.js` | **真实 P2，已修**（见下）。原型污染：`stripPrototypePollutionKeys` 会去掉 store 值及 companionFiles 内的 `__proto__` / `constructor` / `prototype`，旧版 v1 迁移后再解析同样剥离；`__proto__` 作为 stores 顶层额外键会被 `key_count` / `extra:` 拒绝；实测 `Object.prototype` 未被污染。 |
| `src/core/customRitual/customRitualStore.js` + `customRitualBackup.js` | 读取稳健：损坏 / 截断 JSON、`null`、`[]`、`123`、`"str"`、空白串、未来 schemaVersion 都回空库且**读取不改写**存储；storage 缺失或 SecurityError 不抛；写入 quota 失败后下一次读取返回未保存的内存库。`sanitizeCustomRitualLibraryForBackup` 对非对象输入回空库，不抛。观察项见下。 |
| `src/core/stablePrefsStore.js` | 稳健。损坏 JSON、非对象顶层、字段类型错、`Infinity` 分钟数都归一为默认；`__proto__` 不污染；SecurityError 读取回默认；quota 写入返回 false 不抛。无 bug。 |
| `src/core/PracticeDaysStore.js` | 稳健。损坏 JSON、非数组 `days`、混入 null / 数字 / 非法日期行被跳过或迁移；`__proto__` 行不污染；storage 抛错或缺失时退化为内存态；quota 写入失败后本次会话仍保留刚记录的分钟。无 bug。 |

## P2：只存有自定义练习 / 收件箱 / 上次首页练习时，导入备份不要求覆盖确认

- 现象（离线复现）：本机只有 `focus-tiger.custom-rituals.v1`（至少 1 个自定义练习）时，`hasLocalPracticeData(storage)` 返回 `false`。`LocalPracticeDataUI` 用它决定 `_needsOverwriteConfirm`，于是导入预览不显示覆盖提示、不要求勾选确认，确认按钮直接可用；导入一个不含自定义练习的文件（例如另一台设备的备份，或迁移后把该键补成 `null` 的 v10 旧备份）会直接 `removeItem` / 覆盖，用户的自定义练习被静默清掉。`focus-tiger.in-app-notifications.v1`、`focus-tiger.last-home-practice.v1` 单独存在时同样被判为空。另外 `maybeRestorePracticeBackupOnBoot` 的「本机白名单全空才自动恢复」判断也依赖同一函数（云端快照不含自定义练习键，故该路径不会清自定义练习，但会把本机收件箱视作空）。
- 根因：`isPracticeBackupStoreEmpty` 的 `switch` 没有 v10 新增的 `last-home-practice.v1` / `in-app-notifications.v1` 和 v11 新增的 `custom-rituals.v1` 分支，三者落到 `default: return true`（永远视为空）。
- 最小修法：在 `isPracticeBackupStoreEmpty` 补三个 case：自定义练习按 `rituals` 数组非空判定；收件箱按 `items` 数组非空判定；上次首页练习按 `kind` 为非空字符串判定。其它键行为不变。
- 回归：`src/core/practiceBackup/practiceBackupImportEdgeGuard.test.js` 的「local data emptiness gate」一组。

## 观察项（未改，供后续判断）

1. `customRitualStore` 读到损坏 JSON 或未来 schemaVersion 时返回空库但不删存储；然而之后任何写入都会覆盖原值：`createCustomRitual` 成功后、以及打开自定义练习库面板时 `ensureCustomRitualStarters` 自动补 starter，都会把损坏 / 未来版本的原字符串覆盖掉。对损坏 JSON 而言原数据本就无法解析（可人工抢救的机会丢失）；未来 schemaVersion 只在降级场景出现。是否要在这两种情况下禁止自动写入、保留原值，涉及产品取舍，留给 Armstrong 判断。
2. 导入文件里 `custom-rituals.v1` 的值为畸形（字符串 / 数组 / `rituals` 非数组）或未来 schemaVersion 时，校验仍通过，落盘时被 `sanitizeCustomRitualLibraryForBackup` 归一为空库，本机自定义练习被替换为空。由于导入本身是整体替换语义，且修复后只要本机有自定义练习就会要求覆盖确认，这里只记录不改。
3. `importPracticeSnapshotAtomic` 对未经 `validatePracticeImportPayload` 的 snapshot（缺 `stores` 或为 `null`）会抛 TypeError；唯一调用方 `LocalPracticeDataUI` 总是先校验，且抛出发生在写入之前，原数据不变，不构成用户可见 bug。
4. `readLocalStoreCount` 对损坏 JSON 的 practice-days 原始串按非空字符串计为 1（仅影响预览计数显示）。
5. 预览分类 `PRACTICE_DATA_CATEGORY_DEFS` 未列出自定义练习，所以「导入后数据变少」警告不会比较自定义练习数量；是否补一行分类涉及 UI 文案，未改。

## 新增离线单测

- `focus-tiger/src/core/practiceBackup/practiceBackupImportEdgeGuard.test.js`
- `focus-tiger/src/core/rendererLocalStorageEdgeGuard.test.js`

## 改动文件

- `focus-tiger/src/core/practiceBackup/practiceBackupSnapshot.js`
- `focus-tiger/src/core/practiceBackup/practiceBackupImportEdgeGuard.test.js`
- `focus-tiger/src/core/rendererLocalStorageEdgeGuard.test.js`
- `focus-tiger/docs/issue-entries/test-renderer-storage-and-backup-import-edge-guard.md`
