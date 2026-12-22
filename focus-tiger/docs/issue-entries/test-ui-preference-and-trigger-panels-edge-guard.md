# 偏好设置与触发器 UI 面板边界审计 + 边界单测（test/ui-preference-and-trigger-panels-edge-guard）

- 日期：2026-12-22（北京时间）
- 分支：`test/ui-preference-and-trigger-panels-edge-guard`
- 基准：`origin/develop` = `1d46bdf3f`
- 范围：6 个目标文件中的 2 个做最小修复 + 新增 1 个定向单测文件 + 本记录；未改 `ISSUE_LEDGER.md`，未触碰 `/workspace/next-batch-bundles/` 现有 bundle 已占用的文件。
- 状态：待人工验收（不标已验）。

## 审计结论与修复

| 面板 | 审计结论 | 修复 |
|---|---|---|
| `PresenceFieldPreferenceUI.js` | 未发现真实 P2。非法存储值（非 `'1'`）回退为关；保存失败会回滚勾选并显示友好文案 `PRESENCE_FIELD_SAVE_FAILED`，不暴露底层报错，且不触发 `onEnabledChange`；连续切换最终状态与最后一次一致；重新打开会清掉失败提示并从存储同步；关闭按钮 / 点外侧关闭正常。无 `destroy()`，但生产中为 `main.js` 单例、不重复挂载，`document` 捕获监听与语言订阅不会累积。`closePanel()` 在已关闭时仍会回调 `onClose`，但回调只移除 body class，幂等无影响。 | 无（仅补测） |
| `TransitionMomentTriggerUI.js` | 未发现真实 P2。`sync()` 按 `canShow()` 控制显示/禁用；`canShow` 变 false 后的点击会被拦截并重新同步隐藏。连点会多次调用 `onActivate`，但宿主 `TransitionMomentUI.tryOpen()` 在已打开时直接返回 false，结果幂等。生产中 `canShowTransitionMomentTrigger()` 恒为 false（C5.1 已取消 Idle 微入口）。`destroy()` 取消语言订阅并移除按钮，重复调用安全。 | 无（仅补测） |
| `DeskStartPreferenceUI.js` | **P2**：①时间框被清空或填入非法值后点 → / Enter / change，`_commitTime` 直接返回，输入框停留在空白/非法显示，与已存偏好不一致（探测：清空后确认为 `""`，重开才恢复 `09:00`）。②存储写入失败（配额满 / 被禁用）时 `setDeskStartPreference` 返回 false 被忽略，仍显示「已保存」✓ 闪现，误导用户（探测复现）。损坏存储 JSON 回退为关闭 + 默认 09:00；重复确认只保留同一值；`dispose()` 移除 document pointerdown、resize 监听、保存闪现计时器、语言订阅与 DOM。 | ①非法/清空时间时调用 `_render()` 还原已存时间；②写入返回 false 时清零 `_savedFlashUntil`、重绘还原并直接返回，不闪现「已保存」、不通知变更。 |
| `HealthShortcutLogPreferenceUI.js` | 未发现真实 P2。非 iPhone/iPad Safari（含桌面端）时开关禁用并显示不可用说明，change 尝试会回滚且不写存储；非法存储值读作关；保存失败回滚并显示友好文案，重开清除；关闭按钮正常。无 `destroy()`，生产为单例挂载。 | 无（仅补测） |
| `MindflowNebulaPreferenceUI.js` | 未发现真实 P2。`MINDFLOW_NEBULA_CHROME_SUSPENDED = true` 时读取恒为关（重新打开显示未勾选，属挂起设计）；保存失败回滚并显示友好文案；连续切换落在最后一次；点外侧 / 关闭按钮正常。无 `destroy()`，生产为单例挂载。 | 无（仅补测） |
| `WorkEndPreferenceUI.js` | **P2**：与 DeskStart 同构的两处问题——非法/清空时间后输入框残留空白显示；存储写入失败仍闪现「已保存」✓（探测复现）。损坏存储回退为关闭 + 默认 22:00；`setVisible` 非 `true` 值按隐藏处理；重复确认 / Enter 提交幂等；取消勾选清除偏好；`dispose()` 移除监听、计时器与 DOM。 | 同 DeskStart：非法时间还原已存值；写入失败不闪现「已保存」并还原显示。 |

毛玻璃半透明属于既定设计，未作为问题处理。

## 新增测试
`src/ui/preferenceAndTriggerPanelsEdgeGuard.test.js`（15 例，纯 Node + 最小 fake DOM，无 jsdom / 无 mock.module）：
- 在场感偏好：非法存储值回退、保存失败回滚与友好提示、连续切换、关闭按钮/点外侧、重开清提示。
- 过渡时刻触发器：`canShow` 显示/拦截、连点与宿主幂等说明、缺少 `canShow`、`destroy()` 幂等。
- 开桌时间：损坏存储、非法/清空时间还原、写入失败不闪现已保存、重复确认、外侧/嵌入关闭、`dispose()` 清理。
- 健康快捷记录：iPhone 可配置与保存失败回滚、不可用平台禁用并忽略切换、非法存储值。
- 心流星云偏好：挂起读取、保存失败回滚、连续切换、外侧/按钮关闭。
- 收工时间：损坏存储与 `setVisible` 非 true、非法时间还原与写入失败不闪现、重复确认/Enter、取消勾选、`dispose()` 清理。

## 验证
- Node 20.20.2 与 Node 24.24.0：新测试 15/15；连同 5 个相关既有测试共 37/37 通过。
- `npm run check:bundle-prepush`：见交付回报。
