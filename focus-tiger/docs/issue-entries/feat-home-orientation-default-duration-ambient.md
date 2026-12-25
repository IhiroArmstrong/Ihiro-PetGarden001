---
ledger: 首包任务包 2 剩余项：首页按已持久化的需求取向预选默认坐禅时长；仅在用户尚未保存时长偏好时生效，不覆盖手动偏好
kind: progress
status: 待合入
updated: 2026-12-26
---

# 首页按需求取向默认预选时长与氛围（包 2 剩余项，2026-12-26，Asia/Shanghai）

分支 `feat/home-orientation-default-duration-ambient`，基线 `origin/develop` @ `e2203c3e5e4c95a9e14a8b34edef95b84de36e6e`。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 目标

取向选择已由 #2606 持久化到 localStorage，但首页时长高亮仍一律用产品默认 10 分钟。本刀在用户还没有自己保存过坐禅时长时，按取向给一个温和的默认高亮。不动 Home Layout V2 骨架，不加断签惩罚，用户随时可改。

## 映射

坐禅时长 chip 只有 10 / 15 / 25 / 45，最短 10。呼吸练习仍是自己的 1 分钟默认，本刀不改。

| 取向 id | 含义 | 默认坐禅时长高亮 | 氛围 |
|---|---|---|---|
| `study-work` | D1 Focus without the noise | 25 | 保持现状 |
| `breath` | D2 Reset between moments | 10（现有最短 chip，也是现默认） | 建议仍为现有轻默认 Mer-Ka-Ba（`singing-bowl`），不打开声音，不写 ambient-pref |
| `mindfulness` | D3 Go deeper into stillness | 15 | 保持现状 |
| `confide` | D4 A quiet place for my thoughts | 10 | 保持现状；不触发模型下载 |
| 无取向 / `browse` / `growth-journey` / 未知 | — | 保持现默认 10 | 保持现状 |

## 改动

- 新增 `src/core/orientationHomeDefaults.js`：纯映射 `ORIENTATION_HOME_DEFAULTS`，以及 `resolveOrientationDefaultFocusMinutes`、`resolveOrientationDefaultAmbientId`、`readPersistedOrientationChoice`、`resolveOrientationAmbientSuggestion`。只读已有取向键和已有偏好键，不新增 localStorage key，不写偏好。
- `src/core/prefStateResolver.js`：只在「产品默认」分支（没有 tired / stable / habitual / 已存时长偏好）用取向默认替换 `FOCUS_DURATION_DEFAULT_MINUTES`。新增只读字段 `highlightUsesProductDefault`。
- `src/ui/FocusDurationPickerUI.js`：渲染 chip 高亮时，仅当读模型仍处于产品默认分支、且传入的 preferred 与该高亮一致时，再按取向（含 session 镜像）套用默认。注入的、与读模型不同的 preferred 不改。不写 `focus-tiger.focus-duration-pref.v1`。
- 新增定向测试 `src/core/orientationHomeDefaults.test.js`。

## 手动偏好保护

`hasStoredFocusDurationPreference` 为真（键存在，含损坏 JSON）时走已存偏好分支，取向不介入。用户点选任一 chip 会写入该键，之后高亮跟用户选择。读取默认不会把取向默认写进偏好键。氛围总开关默认关闭的既有规则不变；氛围建议函数在已有 `ambient-pref.v1` 时返回原 fallback，且从不写入。

## 未做

- 没有改氛围控制器或声音面板：D2 的轻建议与现有默认曲 Mer-Ka-Ba 相同，冷开面板仍显示 Off，避免破坏 opt-in / 静音规则。
- 没有改呼吸练习的 1 分钟默认。
- 没有浏览器点击走查。

## 改动文件

| 文件 | 类型 |
|---|---|
| `focus-tiger/src/core/orientationHomeDefaults.js` | 新增 |
| `focus-tiger/src/core/orientationHomeDefaults.test.js` | 新增 |
| `focus-tiger/src/core/prefStateResolver.js` | 修改 |
| `focus-tiger/src/ui/FocusDurationPickerUI.js` | 修改 |
| `focus-tiger/docs/issue-entries/feat-home-orientation-default-duration-ambient.md` | 新增 |
