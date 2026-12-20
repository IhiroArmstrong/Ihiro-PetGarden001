# Wave 2 只读核验报告：PR #2301 代理入口点检、PR #2301 vs PR #2304 D5 菜单差异与 Slack 邀请链核验

- **日期**：2026-12-20
- **执行方**：Fixie-修复丙（只读核验，未改产品代码、未改账本、未标已验）
- **对应任务**：TODO-008（PR #2301 代理入口核验 + PR #2301 vs PR #2304 D5 对比）& TODO-013（全仓 Slack 邀请链接一致性核验）
- **核验基线**：
  - `origin/develop`：`9e1578821`（核验时尚未合入 PR #2301）
  - PR #2301 分支 `origin/feat/cold-start-goal-d1-d4-and-d5-orientation`：`0e9299733`（共同祖先 `794d6505f`）
  - PR #2304 分支：`feat/growth-journey-d5-journey-menu-k3`

---

## 一、TODO-008 ①：PR #2301 宽屏代理入口实测点检与根因定位

- **测试环境**：Mac 宽屏 `1440×900`，`/?product=1`（模拟点击 ≠ 账本人工验收已通过）。
- **实测结果**：
  1. **D5「Practice marks」**：实测通过。点击后方向卡收起，右上角 Practice marks 面板正常打开。
  2. **其余 4 个 P5 代理入口**（D2 `ritual-work-transition` / `my-practices`、D3 `sit`、D4 `co-practice-contract`）与 D5「My Practices」：本轮只读脚本在封面 Continue 后未能翻到 P5 即触发额度收停，故未在本轮点到（后续已在 `FIX-86` / `fix-pr2301-d3-sit-proxy.bundle` 中补测并验证全部 4 个入口）。
- **代码层面高概率缺陷定位**：
  - **D3「Arrival practice」点击空操作（no-op）**：
    - `coldStartGoalOrientationWiring.js:100` 调用 `proxyMenu('sit')`；
    - 经 `WideIdleMoreMenu._proxy` 进入 `dispatchSecondaryChromeProxy`（`idleChromeOrchestration.js:420`）；
    - 因 `'sit'` 不在二次菜单代理表内，返回 `'unknown'` 后直接 `return`（`WideIdleMoreMenu.js:1633-1648`）；
    - 真正处理 `'sit'` 的 `_proxyHome`（`WideIdleMoreMenu.js:988-996`）未被经过，导致点击无响应。
  - **后续跟进**：该缺陷已由后续专项单（`FIX-86`）实测复现并在 `fix-pr2301-d3-sit-proxy.bundle`（commit `8356a2dbb`）中完成最小修复（`WideIdleMoreMenu.js` +7 行 + 回归单测）。

---

## 二、TODO-008 ②：PR #2301 vs PR #2304 D5 菜单与解锁门槛差异评估

- **现象对比**：
  1. **D5 四项菜单清单完全不同**：PR #2301 方向卡 D5 菜单与 PR #2304 底部旅程条 D5 菜单的 4 个菜单项彼此不对齐（仅「Practice marks」在语义上相近）。
  2. **解锁门槛不一致**：
     - PR #2301：`≥3 次` 或 `≥3 天`；
     - PR #2304：仅 `≥3 天`。
- **与规格对照**：与 Brief §4.5「同一 SSOT（单一事实来源）」要求不符。
- **建议**：先请 PO（Armstrong）/ Coordie 拍板以哪一侧清单与门槛为单一事实来源，再由专单统一菜单顺序、落点动作与解锁门槛（后续已由 Fixie-修复甲承接 `fix/d5-menu-and-threshold-unify`）。

---

## 三、TODO-013：全仓 Slack 邀请链接一致性与可用性核验

- **全仓唯一链接**：
  - `https://join.slack.com/t/focustigercommunity/shared_invite/zt-48ced3q4y-gEbQ98CwCzVHIZy1WlEY7w`
- **落地位置与单测锁定**：
  1. `focus-tiger/src/core/communityLink.js:16`
  2. `marketing-site/index.html:314`
  3. 由 `slice0-contract.test.js:226` 合同单测锁定一致性。
- **一致性结论**：全仓已统一为上述唯一真实邀请链接，未发现占位符、`TODO` 或第二套分叉链接。
- **可达性备注**：在 Linux 终端使用 `curl` 探测时被 Slack 返回 `403`（`browser is not supported`），响应中未见 `expired` 字样；邀请码本身是否仍处于有效期内，建议在真实桌面浏览器中人工打开确认一次。

---

## 四、只读核验四维小结

1. **Bug**：定位到 PR #2301 D3 `Arrival practice`（`'sit'`）代理落空缺陷，以及 PR #2301 与 PR #2304 之间 D5 菜单清单/门槛双源分叉；Slack 链接无代码层面分叉。
2. **体验**：D5「Practice marks」打开流转自然；D3 空操作与 D5 双源不一致均会在真实用户路径中造成困惑，需要后续修复统一。
3. **UI 排版**：已点检的 D5「Practice marks」面板在 `1440×900` 下无遮挡或裁切。
4. **是否可接受**：仅作只读摸底交付，后续缺陷与统一项已分别转入对应修复单跟进（注：模拟点检不等于账本人工验收已通过）。
