# Home layout M4 · 右栏五入口短报告

## 白话

右栏五张卡现在会真正打开原来的功能面板（和菜单里点同一项同一条路），不是只弹出某一组菜单列表。卡片右上故意不画 ⋯。Web 测试页上看不到 Thought Drop 那一行是正常的（首包倾诉在 Electron 里开，不是 Web 里关功能）。

## 拦路虎与依赖

| 项 | 结论 |
|---|---|
| #2049 顶栏 | 已合入 develop |
| #2050 蒲团白影 | **仍 OPEN**，与右栏无代码重叠；**不挡** M4 开工 |
| 已有 M4 PR | 无；本旁支 `feature/home-layout-m4-right` |

## 计划 → 现状 → 还差

- **计划**：五入口真开、无 ⋯、可见性闸、短报告与截图。
- **现状**：`homeLayoutV2RightWire.js` + 骨架右栏隐藏 ⋯、按闸显隐、点击走 `proxyMenuItem` 同源 handler；单测 `homeLayoutV2RightWire.test.js` 绿。
- **还差**：本机 1280×800 逐个点开截图验收；Electron 上 Thought Drop 实点；CI `test:pr-smoke`；图标/副标题与原面板逐项对照（本刀未加卡面图标）。

## 点击顺序（待你 / 核对员实点补图）

1. Begin Practice 短坐 → Leave 回首页  
2. Notifications  
3. Sit with Yin → Quiet together 面板 → 关闭回首页  
4. Thought Drop → **Web 无行**；Electron 开倾诉 → 关闭  
5. Guided meditation → 引导冥想面板（闸开时）  
6. Sit with a question → T79 面板  
7. Practice log → Journey log  

## PR / 提交

- 分支：`feature/home-layout-m4-right`（待 push）
- 任务 ID：`home-layout-m4-right`

## 待拍板

- Web 验收是否接受「Thought Drop 卡隐藏 + 报告写明」；Electron 首包实机倾诉由谁点签。

## Checks

- 本地：`node --test src/ui/homeLayoutV2RightWire.test.js` ✅  
- 推送前：`npm run test:e2e:smoke`（本回合未跑完）

