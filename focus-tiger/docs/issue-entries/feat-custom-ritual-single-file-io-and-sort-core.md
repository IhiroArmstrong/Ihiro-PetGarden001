---
ledger: 排队表 #16 · 自定义练习单条文件导入导出 + 练习列表排序纯核心模块
kind: progress
status: 待合入
updated: 2026-12-26
---

# feat/custom-ritual-single-file-io-and-sort-core（2026-12-26，Asia/Shanghai）

分支 `feat/custom-ritual-single-file-io-and-sort-core`，基线 `origin/develop` @ `e5e83e7d6`。排队表 #16 的纯核心层：只新增文件，不接 UI（`CustomRitualsLibraryPanelUI.js` 仍由其他在途 PR 占用），后续 UI 只需接线。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 新增文件

| 文件 | 说明 |
|---|---|
| `focus-tiger/src/core/customRitual/customRitualFileIoAndSort.js` | 单条练习文件导出序列化、导入解析校验、列表排序纯函数 |
| `focus-tiger/src/core/customRitual/customRitualFileIoAndSort.test.js` | 30 条离线单测 |
| `focus-tiger/docs/issue-entries/feat-custom-ritual-single-file-io-and-sort-core.md` | 本记录 |

## 文件格式

```
{
  "kind": "samatia-custom-practice-file",
  "schemaVersion": 1,
  "ritual": { "schemaVersion": 1, "title", "locale", "ambientSoundId", "steps" }
}
```

只保留可移植的练习定义；本地 `id`、`origin`、`createdAt` / `updatedAt` / `lastUsedAt`、分享元数据（`editToken`、`shareId`、`shareToken`、`shareUrl` 等）一律不写入，导入时也丢弃。设备本地的 `user-*` 环境音写成 `null`（音频文件不随练习文件走）。

## 导出 API

- `serializeSingleCustomRitualFile(ritual)` → `{ ok: true, filename, json, byteLength, payload }` 或 `{ ok: false, errorCode }`，不抛异常。文件名 `<slug>.samatia-practice.json`：保留 Unicode 字母/数字（含中日文），其余字符（含 `/`、`\`、`..`、控制字符、系统保留字符）替换为 `-`，最长 60 字符；空 slug 回退 `custom-practice`；Windows 保留设备名加 `practice-` 前缀。
- `parseSingleCustomRitualFile(rawText)` → `{ ok: true, ritual }` 或 `{ ok: false, errorCode }`。`ritual` 可直接交给 `createCustomRitual({ ...ritual, origin: 'user' })`。不泄露原始 `err.message`。
- `sortCustomRituals(list, mode = 'manual')` → 新的浅拷贝数组，不修改入参。`recent`（`lastUsedAt` → `updatedAt` → `createdAt`，降序，无有效时间的排后面）、`title`（去空白、忽略大小写）、`duration`（按步骤计时总秒数升序，bell / prompt 不计时，非法时长忽略）、`manual`（原序）；并列保持原顺序；未知 mode 按 `manual`；非数组返回 `[]`；畸形条目不抛异常。
- 常量：`CUSTOM_RITUAL_FILE_KIND`、`CUSTOM_RITUAL_FILE_SCHEMA_VERSION`、`CUSTOM_RITUAL_FILE_EXTENSION`、`MAX_SINGLE_RITUAL_FILE_BYTES`（64 KiB）、`CUSTOM_RITUAL_SORT_MODES`、`CUSTOM_RITUAL_FILE_ERROR`、时长上限常量。

## 校验规则（导入与导出共用）

- 超过 64 KiB（UTF-8 字节）在 `JSON.parse` 前拒绝 `too_large`；容忍开头 BOM。
- 非字符串 `not_string`；空 `empty`；畸形 JSON `parse`；非对象 `structure`；`kind` 不符 `invalid_kind`；文件 `schemaVersion` 非 1 `unsupported_schema_version`；ritual 内 `schemaVersion` 非 1 `unsupported_ritual_schema_version`。
- 标题：去 HTML 标签与控制字符、trim，空 → `invalid_title`；超过 40 字截断。
- locale：缺失 → `en`；非 `en` / `ja` → `invalid_locale`。
- 步骤：非数组 `invalid_steps`；0 步 `empty_steps`；超过 12 步 `too_many_steps`；未知 kind `invalid_step_kind`。
- 时长一律不静默取默认值，必须是有限整数：breath 的 inhale/exhale 1..600 秒、hold/wait 0..600 秒、rounds 1..999；silence 的 durationSec 1..86400 秒，intervalBellSec 可选 0..86400。NaN / Infinity / 负数 / 0（要求正数的字段）/ 小数 / 字符串 / 缺失 / 超上限 → `invalid_duration`。
- bell role 非 open/interval/close、prompt 文本清洗后为空 → `invalid_step`；prompt 超过 120 字截断。
- 内嵌音频字节 / `data:audio/` → `audio_bytes_rejected`。
- `__proto__` / `constructor` / `prototype` 键被忽略，输出逐字段构造，不污染 `Object.prototype`。

## 验证

- `node --test src/core/customRitual/*.test.js`：Node 24 与 Node 20 均 117/117 通过，0 skip。
- 5 项仓库门禁与 `bundle:pack` 结果见交付回报。
