---
ledger: 阿寅 3 组试播精灵序列入库（halo-smile-breath-bow / lotus-rising-halo / magic-golden-stars）
kind: progress
status: 跟进中
updated: 2026-12-21
---

# feat/yin-3-clean-sprite-sequences · 阿寅 3 组试播精灵序列抽帧精抠入库

状态 `跟进中`。不改 ISSUE_LEDGER.md 已有行。**未标已验**，待 Armstrong 在 `http://127.0.0.1:5173/` 右侧调试面板「入库素材（逐条试播）」点播确认。未 push、未开 PR。

基线：`origin/develop` `ee5ad90c9`。

## 入库内容

| key | 目录 | 源片截取 | 帧数 | fps | 中文标签 |
| --- | --- | --- | --- | --- | --- |
| `haloSmileBreathBow` | `halo-smile-breath-bow/` | 0.00–10.00s（源帧 1–241）均匀 | 72 | 7 | 光环微笑深呼吸鞠躬 (试播) |
| `lotusRisingHalo` | `lotus-rising-halo/` | 0.00–3.80s（源帧 1–92）均匀 | 30 | 8 | 莲花升起+脑后金光环 (试播) |
| `magicGoldenStars` | `magic-golden-stars/` | 0.00–3.80s（源帧 1–92）均匀 | 30 | 8 | 双爪魔法金星 (试播) |

- 源片均为 1056×864、24fps、241 帧、10.04s，白底；输出保持 1056×864 PNG RGBA，命名 `frame_001.png` 起连续。
- 新目录位于 `public/sprites/tiger-cub/monk-robe-default/`，未改动任何已有素材。
- `SPRITE_SEQUENCES` 三条均 `preload: false`，不绑定 emotion key；插入在 `lotusChestHalo` 与 `sessionComplete` 之间（中段），与 `starRingJuggling`（末尾追加）不相邻。
- `src/core/EmotionController.js` 的 `sequenceLabels` 在 `lotusChestHalo` 之后加入三条中文名。

## 抠图

- 沿用 star-ring-juggling 精抠规则：只去除与画布四边连通的外围背景，不清理角色内部封闭白区（眼白、白毛保留）。
- 背景按每帧边框估计的底色判定（部分帧底色偏暖），外缘过渡带做软 alpha 与去白底溢色。
- 金色光环 / 地面金色光晕作为半透明暖金处理；光环中心的白亮芯保留为亮白色；坐垫底部接触阴影转为深色半透明。

## 已知观感（待人工判断）

- 金色光环在深色底 `#1f2428` 上偏灰黄，不如白底源片明亮；部分帧光环白亮芯呈断续白弧。
- `magic-golden-stars` 双爪上的魔法金星在深色底上偏暗、略带灰绿。
- `halo-smile-breath-bow` 鞠躬段头顶附近有少量浅色残块。
- 米色底 `#eae4d8` 上整体干净。

## 验证

- 新增 `src/character/yin3CleanSpriteSequences.test.js`：三条登记项、中文标签、磁盘帧数与命名、1056×864 RGBA。
- 结果见汇报。

## 复抠：光环 / 双爪亮芯保留实心 alpha（2026-12-21 晚）

上一版在深色底 #1f2428 上的 3 处瑕疵（lotus-rising-halo 脑后光环白芯双层暗线、magic-golden-stars 双爪金光透底发灰绿、halo-smile-breath-bow 光环偏灰）同因：把不与外围背景连通的亮芯 / 实体内部亮像素误降了 alpha。

本轮重抠 132 帧（源片与截取范围不变），规则：

- 外围背景 bg_mask 严格只取与画布四边连通的近白像素（min(R,G,B) >= 244 且 max-min <= 12，或 min >= 232、R-B <= 14、max-min <= 24 的偏暖近白），alpha = 0；任何不接触四边的内部白区（眼白、白毛、莲花高光、光环白芯）不删。
- 半透明只允许出现在与 bg_mask 连通的外围淡色发光带：光环白芯夹在暖金环带中间、不连通 bg_mask，保持 alpha = 255；双爪魔法金星位于角色实体内部，保持 alpha = 255。
- 外围淡金光晕按 R-B 给软 alpha，并对 #ffffff 做去白底溢色，保持暖金。
- 轮廓 1–2px 抗锯齿边去白边时 alpha 下限 0.25，避免僧袍外缘黑色噪点。
- 坐垫底部接触阴影（含画面下部 y >= 765 与背景 / 边框连通的偏灰阴影）转为深色半透明。

目检（preview-all-3.png，左 #1f2428 / 右 #eae4d8，取 halo frame_012、lotus frame_026、magic frame_029）：
- lotus 脑后光环白芯实心亮白，双层暗线消失；
- magic 双爪金星暖金实芯，不再透底发灰绿；僧袍左右下外缘无黑色噪点；
- halo 光环核心暖金明亮；
- 米色底干净，眼白 / 白毛无误抠。

仍待人工判断：lotus-rising-halo 右侧尾巴下方凹角有一小块近白残留，在深色底下可见浅灰白边（米色底不明显）；halo-smile-breath-bow 鞠躬段（约 frame_055 之后）源片的暖金光晕铺满到画布边缘，深色底下外圈呈偏灰的淡金雾。
