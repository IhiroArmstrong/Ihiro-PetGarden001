# Task Brief · T122 阿寅分阶段抚摸（鼻子 Boop / 头部三阶段抚摸 / 拉尾巴）

> **状态**：**方案 A 已拍板 · 交互闭环已实现（本支）**（PO Armstrong 2026-12-21 拍板方案 A）· 专用美术帧到位前使用现有序列近似。  
> **代号**：**T122**（Coordie 锁定编号；来源 F-146，PROCESS.md「扩展 PointerInteraction：鼻子 Boop、拉尾巴、抚摸分阶段递进」）。  
> **关联**：PR 只写 **Relates to #627**，不写 Closes #627。  
> **分支**：feat/t122-yin-staged-petting  
> **相邻**：状态片 [t122-yin-staged-petting.md](../task-entries/t122-yin-staged-petting.md) · 过程片 [feat-t122-yin-staged-petting.md](../issue-entries/feat-t122-yin-staged-petting.md)。  
> **不是**：补产新美术帧、3D \`PointerInteraction.js\` 改造、改动 2026-08-16 拍板的轻点头顶 \`earWiggleHeadTouch\`。

## 一句话

在产品壳 Idle 态，按精灵帧坐标识别阿寅的鼻子 / 尾巴 / 头：点鼻眨眼、连续点鼻歪头、按住摸头按时长分三阶段、拉尾回头看；全部沿用 Idle 轻点的门闩，反应走一张可替换序列表。

## 1. 已拍板口径（Armstrong 2026-12-21 · 方案 A）

1. 先在 \`IdleYinTapAnchorUI\` 上接三块热区 + 抚摸计时状态机，反应用「现有序列 + 轻微 CSS 位移」跑通闭环。
2. 每个反应走一个可替换的映射表，美术补帧后只换序列名。
3. 接受 >3s 与拉尾的表现为「近似」，先弱后强。

## 2. 现状（实查 origin/develop 16e75567f）

| 事实 | 出处 |
|---|---|
| 设计规则：摸头分阶段；Celebrating 期间摸头忽略、不排队；点鼻眨眼；连续点鼻单一层级无奈卖萌；轻拖尾回头看拖拽方向 | EMOTION_BIBLE.md L235–248 |
| 产品壳里阿寅唯一点击入口是 \`IdleYinTapAnchorUI\` 的透明 \`<button>\`，只监听 \`click\`，播 \`earWiggleHeadTouch\` | src/ui/IdleYinTapAnchorUI.js；src/core/idleYinTapGate.js |
| 额头 hit 框不覆盖画面右侧卷尾；尾区需在 hit 框之外接收 pointer | 本刀按 1280×800 几何核算 |
| 武装条件 \`canPlayIdleYinTap\`：IDLE、非 focusing、非 overlayBusy、idle/smiling、occupancy 允许 | src/core/idleYinTapGate.js |
| \`window.__emotionController\` / \`window.__spritePlayer\` 仅 DEV 挂载，产品壳不可依赖 | src/main.js |

## 3. 本刀实现

### 3.1 独立核心模块 src/core/idleYinStagedPetting.js

- 参考帧 1056×864；热区（帧图像素）：nose x 490..560 / y 300..350，tail x 695..815 / y 380..575，head x 340..700 / y 110..295。优先级 **nose > tail > head**，其余为 \`body\`。
- \`yinSpriteContainRect\` / \`clientPointToYinSprite\`：按 \`object-fit: contain\` 居中绘制框把视口坐标换算到帧图像素；零宽高或非法输入返回 null。\`normalizedToYinSprite\` 支持 0..1 归一化坐标。
- 可替换序列表 \`YIN_STAGED_PETTING_SEQUENCES\`：
  - noseBoop → \`blink-smile\`
  - noseBoopStreak（4000ms 窗口内连续 ≥3 次）→ \`tilt-think\`
  - headStage1（0–1s）→ \`ear-wiggle-head-touch\`
  - headStage2（1–3s）→ \`blink-smile\`
  - headStage3（>3s）→ \`blink-smile\`，\`stage: 'deep-relax'\`、\`motionHint: 'gentle-sway'\`，预留 \`pet-head-deep-relax\`
  - tailPull → 向左拖 \`gaze-p1-center-blink-left\`，向右拖或原地点尾 \`gaze-p3-toward-right\`，预留专用回头看尾序列
- 状态机 \`createIdleYinStagedPettingController({ canInteract, onTrigger, now, setTimer, clearTimer })\`：pointerdown / move / up / cancel；头部按下即 stage 1，1000ms 进 stage 2，>3000ms 进 stage 3，每阶段只触发一次；抬起 / 取消清计时；门闩关闭时不开始并取消进行中的按住。body 区返回 \`handled: false\`，回落原轻点。

### 3.2 最小接线 src/ui/IdleYinTapAnchorUI.js

- 在构造函数 click 监听之后新增 \`_bindStagedPetting()\`，用 document 捕获阶段 pointer 监听（尾区在额头 hit 框外）。
- 门闩沿用 \`isArmed()\`（main 由 \`canPlayIdleYinTap\` 推导并调用 \`setArmed\`）；解除武装时取消进行中的手势。
- 命中鼻 / 尾 / 头时，用捕获阶段 click 监听吞掉随后那一次 click，避免再触发原 \`onTap\`；宏任务后自动清除吞掉标记，键盘 Enter/Space 轻点不受影响。body 区与键盘轻点保持原行为。
- 反应通过可选回调 \`handlers.onStagedPetting(detail)\` 与冒泡 \`CustomEvent('samatia:yin-staged-petting', { detail })\` 对外暴露；stage 3 给 \`#sprite-stage\` 加 \`ft-yin-gentle-sway\` 轻微左右位移，抬起移除。
- 避开 40de3aee6 在提示气泡 CSS 段（约 L350）的改动。**main.js 零改动（仍 7654 行）。**

### 3.3 已知边界

- 序列播放尚未接入 EmotionController：本支只产出事件与 detail（含 \`playerKey\`）。正式播放需后续在 main 监听该事件（或由 Armstrong 决定接线方式），因此当前产品壳里鼻 / 尾 / 分阶段反应**还不会播放对应序列**；stage 3 的轻微左右位移可见。
- 轻点头顶若落在 head 热区内，会被当作头部按住 stage 1（同为 \`ear-wiggle-head-touch\`）。

## 4. 后续（不在本刀）

- 播放接线（main 或独立桥接模块）。
- 补产 \`pet-head-squint\`、\`pet-head-deep-relax\`、\`tail-pull-lookback-left/right\`、可选 \`nose-boop-helpless\`，到位后只改序列表。
- 真机微调热区像素。

## 5. 验收

- 定向单测覆盖三热区与优先级、坐标换算、三阶段阈值、连续点鼻与窗口重置、拉尾方向、body 回落、非 Idle 门闩、序列表常量、UI 接线契约。
- \`npm run audit:b1-architecture-gate\` 与 \`npm run docs:check\` 通过。
- 不标已验；人工验收由 Armstrong 决定。
