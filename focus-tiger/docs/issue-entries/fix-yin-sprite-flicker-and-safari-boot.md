---
ledger: Wave 2 Track D · SC-01 小老虎动画每帧闪烁 + SC-02 Safari 5173 卡 Loading
kind: progress
status: 待合入
updated: 2027-01-01
---

# fix/yin-sprite-flicker-and-safari-boot

分支 `fix/yin-sprite-flicker-and-safari-boot`，基线 `origin/develop` @ `7ef965a8f`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## SC-01 小老虎每帧闪烁

- 现象：任意动画播放时，小老虎轮廓整体明暗逐帧跳变。
- 根因：T157 同源光照层 `.ft-yin-zen-light` 用当前帧 PNG 作为 `mask-image`。每次切帧直接改可见光层的 mask，新 mask 图尚未解码的那一帧光层为空，于是光晕每帧消失再出现。对照录屏：隐藏光层后轮廓不再跳变；只去掉 filter / transition / 地面阴影仍跳变。
- 修法：`yinZenRoomLighting.js` 为 current / outgoing 各加一块隐藏缓冲光层。切帧时旧 mask 继续显示，新 mask 先画在隐藏层并 `decode()`，解码完成且仍是最新帧时才互换前后层。过期解码结果丢弃。
- 附带修正：缓冲层插入会触发 stage 子节点观察者；同步观察者（单测 FakeMO）会在 `this.light` 尚未排到最后时重入 `_keepLightsOnTop`，造成死循环。加重入保护。
- `/public/sprites/`：产品运行时代码里帧路径本来就是 `/sprites/...`（`CharacterConfig.js`）。Vite 对 `/public/...` 请求仍返回 200，只打印 “served at the root path” 警告；Chromium 与 WebKit 打开 `/?product=1` 均未请求 `/public/`。仍做防御：`normalizeFrameSrc` 把 `/public/sprites/` 归一为 `/sprites/`；`ui-kit/demo.html` 的相对路径 `../public/sprites/...` 改为 `../sprites/...`。
- 实测：1440×900 Chromium `/?product=1` 录屏，老虎头部区域相邻帧差由原来的约 40 降到约 1.5–6，轮廓不再逐帧明暗跳变。

## SC-02 Safari 卡在 Loading

- 正常 Playwright WebKit（Safari 27 UA）打开 `/?product=1` 能进入主界面，loading mask 隐藏。
- 复现：当 `localStorage` 或 `sessionStorage` 的 getter 抛 `SecurityError: The operation is insecure.`（Safari 在网站数据被阻止等情况下会这样），`main.js` 启动里的 `typeof localStorage !== 'undefined' ? localStorage : null` 直接抛错，`init()` 在揭开 loading mask 之前失败，页面停在 “Loading…”。日志栈：`init@main.js:815` 与 `init@main.js:3002`。
- 修法：`index.html` 在模块脚本之前加一段同步内联脚本。探测两个存储；读取抛错时用可配置属性替换为内存 Storage。正常存储不动。`main.js` 不改（已 7630 行，接近上限）。
- 实测：WebKit 下分别让 localStorage、sessionStorage getter 抛错，修复后 loading mask 均为 `none` 且 `__FT_APP_READY__ === true`；正常 WebKit 仍正常进入。

## 测试

- `src/character/yinZenRoomLighting.test.js`：路径归一、运行时无 `/public/sprites/` URL、解码完成前保留上一帧 mask、过期解码不覆盖新帧。
- `src/boot/safariStorageBootGuard.test.js`：抛错存储被替换、正常存储保持原对象、只替换被阻止的那一个。
