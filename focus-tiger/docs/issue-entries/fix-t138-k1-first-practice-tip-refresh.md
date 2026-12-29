---
ledger: T138-K1 首次练习结束页轻提示刷新后再次出现
kind: progress
status: 待合入
updated: 2026-12-29
---

# T138-K1 首次练习结束页轻提示刷新后重复出现（2026-12-29，Asia/Shanghai）

分支 `fix/t138-k1-first-practice-tip-refresh`，基线 `origin/develop` @ `26e2d94e81bbfccef546d293edd6cc921eba1563`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验，待 Armstrong 验收。

## 原始问题

T138-K1 遗留：首次练习结束页的轻提示，在旅程日志仍为空时刷新后会再次出现。

## 实际渲染顺序

1. 打开五步静坐时，`SimpleSitUI.open()` 调用 `resolveFirstPracticeThisOpen()`，记下本次是否为首次（`tipFirstThisOpen`）。默认只读旅程日志；同一实例内存中的 `finishedSitCount` 只记录本页已完成的次数。
2. 用户进入第五步 `closing` 时，练习尚未完成。`handleFlowChange()` 调用 `render()`，再由 `renderFirstPracticeTip()` 创建并显示提示。
3. 完成时，`simpleSitFlow.emit()` 先通知监听器；`handleFlowChange()` 增加内存中的 `finishedSitCount`，随后再次 `render()`，复用已有提示。所有监听器执行完后，`emit()` 才调用流程的 `onComplete`，进而调用 `SimpleSitUI` 构造参数中的 `options.onComplete`。
4. 正式入口 `homeLayoutV2RightWire.js` 与 `ConfideToYinUI.js` 都通过 `sharedSimpleSitUI.js` 打开同一个共享实例，未传入 `onComplete`。共享五步静坐本身不写旅程日志，所以刷新后旅程日志仍为空。

因此，提示先于正常完成渲染，也先于调用方的完成回调。除非极端情况（例如计时器一次跳过第五步的起始阶段），正常流程会先在未完成的第五步显示提示；一次跳转直接完成时，同一次 `emit()` 仍先渲染提示，再调用完成回调。

## 修复

- 仅修改提示模块 `src/ui/firstPracticeGentleTriggerTip.js`：首次实际创建提示后，向 `sessionStorage` 写入 `samatia-session:first-practice-tip-shown` = `1`。
- 同一浏览器会话刷新后，即使旅程日志仍为空，新的提示也不再创建。当前结束页复用已创建的实例，完成、切换语言或退回第五步时仍保持原有显示行为。
- 用户看到第五步提示后、点击最终完成前刷新，同样视为已经看过。未显示提示（提前关闭、回访用户）不写标记。
- 不写 `localStorage`，不新增登记键。该键不符合 `focus-tiger.*.v1` 扫描规则。`sessionStorage` 不可用或抛错时不影响当前提示，沿用原先的内存与旅程日志判断。
- 范围仅限同一浏览器会话；关闭该会话后 `sessionStorage` 结束。

## 测试

`src/ui/firstPracticeGentleTriggerTip.test.js` 新增通过真实 `SimpleSitUI` 的定向用例：首次显示早于完成回调、当前页复用、刷新模拟后不再显示、提前看到结束页、未显示时不记录、存储异常。Node 20.20.2 与 Node 24.24.0 各运行提示、静坐、共享静坐与 `localStateKeyLiteralScan` 测试，均为 73 通过。

## 范围

未改 `SimpleSitUI.js`、桌面主进程、`localStateKeys*`、备份登记、冻结主 JSON，未提交 `localeSliceModules.js`。
