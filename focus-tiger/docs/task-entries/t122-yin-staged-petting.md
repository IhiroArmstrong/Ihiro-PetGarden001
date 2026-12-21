---
id: t122-yin-staged-petting
kind: feature
status: 方案 A 交互闭环已实现（本地 bundle，未 push）· 序列播放接线与专用美术帧待后续
updated: 2026-12-21
---

T122：阿寅分阶段抚摸（来源 F-146）。Brief 见 [task-t122-yin-staged-petting.md](../task-briefs/task-t122-yin-staged-petting.md)。Relates to #627。

Armstrong 2026-12-21 拍板方案 A：先用现有序列 + 轻微 CSS 位移跑通鼻子 Boop / 头部三阶段抚摸 / 拉尾巴的交互闭环，反应走可替换序列表，美术补帧后只换序列名。

本刀：新增 src/core/idleYinStagedPetting.js（帧图坐标热区 nose > tail > head、contain 坐标换算、序列表、pointer 状态机）；IdleYinTapAnchorUI.js 最小接线，沿用 isArmed 门闩，反应经 onStagedPetting 回调与 samatia:yin-staged-petting 事件暴露。序列播放已通过 idleYinStagedPettingPlayback.js 接入正式 EmotionController / spritePlayer；main.js 原 inline onTap 移入该 helper，行数保持 7654。
