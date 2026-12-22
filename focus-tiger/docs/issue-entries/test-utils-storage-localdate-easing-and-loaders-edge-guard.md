---
ledger: src/utils 六个底层工具模块（Storage / localDate / Easing / Loaders / Constants / configurePBRTextures）边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/utils-storage-localdate-easing-and-loaders-edge-guard

基线：`origin/develop` `7d81d0aeb`。只新增离线单测与本条目，未改业务源码。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/utils/Storage.js` | 未发现真实 P1/P2。损坏 / 截断 JSON、`QuotaExceededError` / `SecurityError`、localStorage getter 抛错、存储缺失或为原始值均静默回退；配额写失败返回 false 且不破坏旧值；`__proto__` / `constructor` 等原型名作为存储键只是普通键，JSON 载荷中的 `__proto__` 不污染 Object.prototype；非字符串键按 localStorage 规则转字符串。已知语义（前次审计已记录）：`setStorage(k, undefined)` 写入字符串 `"undefined"`，读回 fallback，调用方不写 undefined，未改。 |
| `src/utils/localDate.js` | 未发现真实 P1/P2。各月 / 各日补零、跨午夜、闰日、世纪闰年 2000-02-29 与非闰 2100、DST 切换日、Date 子类、本地日界前后 1ms 均正确；Invalid Date、越界时间戳（超出 ±8.64e15）、±Infinity、非法字符串回退当天。观察：Symbol / BigInt / 抛错的 valueOf 对象会抛 TypeError，但全部生产调用方传入 Date / 时间戳 / `new Date(...)`，不可达，未改。已知语义：纯日期字符串按 UTC 午夜解析，前次审计已锁定。 |
| `src/utils/Easing.js` | 未发现真实 P1/P2。端点 0→0、1→1，[0,1] 内单调且落在 [0,1]，easeInOutQuad 在 0.5 处连续；区间外按多项式外推是既有语义，且已被 `src/feedback/eyeTrackingAmbienceEasingEdgeGuard.test.js` 锁定；调用方 PoseManager / IncenseGreeting 均先把 t 夹到 [0,1]。为避免破坏既有语义与既有测试，不加夹紧。sineWave 幅度 [-1,1]、按周期重复。 |
| `src/utils/Loaders.js` | 未发现真实 P1/P2。GLTFLoader 单例复用并挂好 Draco（`/draco/`）与 KTX2（`/basis/`）解码器；加载失败、空串 / undefined / null 路径均 reject 不悬挂；底层同步抛错转为 reject；并发请求中单个失败不影响其他请求。loadTexture 每次新建 TextureLoader，失败 / 同步抛错均 reject，调用方 IncenseGreeting / FocusVisualizer 均 catch 并使用占位贴图。观察（当前不可达）：若首次 `loadGLTF` 不传 renderer，KTX2Loader 不会 `detectSupport`，之后传入 renderer 也因单例复用而不再检测，加载 KTX2 贴图时会报缺少初始化；生产调用方 PoseManager.preload(renderer) 与 TigerCharacter.load(glbPath, renderer) 均传 renderer，未改。 |
| `src/utils/Constants.js` | 未发现真实 P1/P2。COLORS 全部为 6 位十六进制色值且可被 THREE.Color 正确解析；`DORMANT_IDLE_MS` 与 `DORMANT_IDLE_HOURS` 单位一致（2h = 7,200,000ms）；`FOCUS_SESSION_DEFAULT_MINUTES` 为 25；老虎 / 场景调参值均为有限数且在归一化范围内；生产代码不修改 COLORS。 |
| `src/utils/configurePBRTextures.js` | 未发现真实 P1/P2。颜色贴图（map / emissiveMap）设 sRGB 并标记重传，数据贴图只设各向异性且保持线性；多材质数组、嵌套子节点、根节点本身是 mesh、重复调用均正确；mesh 无材质、材质槽为 null / undefined、材质无贴图均跳过；非 mesh 对象即使带 material 也不处理。object / renderer 为 null 时抛 TypeError，但调用方 PoseManager.preload 与 render-compare 均在模型加载成功后传入有效 scene 与 renderer，未改。 |

## 新增单测

- `src/utils/utilsEdgeGuard.test.js`（38 项：Storage 9、localDate 7、Easing 5、Constants 5、configurePBRTextures 6、Loaders 6）。Loaders 用例以 stub 替换 three.js loader 原型，不联网、不依赖 DOM，结束后还原。测试中不出现产品存储键字面量，只用合成键 `utils-edge-guard.*`。

未标已验，待人工确认。
