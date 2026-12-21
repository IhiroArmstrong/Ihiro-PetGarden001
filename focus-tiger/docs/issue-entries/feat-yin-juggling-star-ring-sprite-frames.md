---
ledger: 阿寅金星环绕 + 抛三色球精灵序列入库（star-ring-juggling）
kind: progress
status: 跟进中
updated: 2026-12-21
---

# feat/yin-juggling-star-ring-sprite-frames · 阿寅金星抛球精灵序列抽帧抠图入库

状态 `跟进中`。不改 ISSUE_LEDGER.md 已有行。**未标已验**，待 Armstrong 人工确认。未 push、未开 PR。

基线：`origin/develop` `16e75567f`。

## 实现

- 源视频 `yin-juggling-three-balls.mp4`：1056×864、24fps、241 帧、10.04s，白底。
- 均匀抽取 80 帧（源帧号 `round(i×240/79)+1`，覆盖首帧到末帧），保持 1056×864 原构图，输出 PNG RGBA `frame_001.png`…`frame_080.png`。
- 抠图：边界连通的亮白低饱和背景候选 → 仅去除与画面四边连通的外围白底（不触碰内部封闭的白毛 / 眼白）；另去除面积足够且平坦的封闭纯白孔洞（手臂与身体、尾巴之间的空隙）。边缘 1–2px 浅色过渡按与白底的距离给部分 alpha，且只在内侧存在深色描边时生效，避免啃掉脸颊浅色绒毛。底部坐垫接触阴影的灰白硬边改为深色半透明软阴影。
- 新目录 `public/sprites/tiger-cub/monk-robe-default/star-ring-juggling/`，未改动任何已有素材。
- `src/character/spriteManifest.js` 新增 `starRingJuggling`（`preload: false`，不绑定 emotion key），并导出 `STAR_RING_JUGGLING_PHASES`：
  - `sit` Phase 1 静坐：001–026（源 0.00–3.17s）
  - `starRing` Phase 2 起身 + 金星环绕：027–050（源 3.29–6.21s）
  - `juggling` Phase 3 抛三色球：051–080（源 6.33–10.00s）

## 精抠修复（第二轮）

- 上一版把头部区域部分封闭白区（`frame_061`–`frame_080` 中的眼白，尤其画面右侧眼白）误判为孔洞清掉。本轮**不再清理任何角色内部封闭白区**：眼白、脸颊 / 肚子白毛、耳朵高光全部还原为源图原色且不透明（`frame_061/062/063/064/066/071/075/079/080` 受影响）。
- 角色外轮廓（绒毛、僧袍）改用按到纯白距离估计 alpha 的软边 + 去白底溢色（unpremultiply against `#ffffff`，低 alpha 处向最近内侧前景色回拉），深色底 `#1f2428` 下原先的锯齿状浅色细边明显减轻、边缘顺滑。
- 金星环 / 光晕沿用上一版的金色半透明处理；上一版已判为背景的外围散点保持透明，避免引入白色噪点。坐垫及其底部接触阴影沿用上一版深色半透明过渡。
- 仍有残留：坐垫左右外缘在深色底上有很淡的浅色细边；部分金星星点间的连线本身较淡、有断续，属源图内容。

## 已知观感

- 见上节「仍有残留」，待美术或 Armstrong 判断是否需要再处理。米色底上不明显。

## 验证

- 新增 `src/character/starRingJugglingManifest.test.js`：登记项、磁盘帧数与命名连续、1056×864 RGBA、三段区间连续覆盖 1…80。
- 定向单测（新测试 + spriteManifest 相关 character 测试）通过；`npm run docs:check` 见汇报。
