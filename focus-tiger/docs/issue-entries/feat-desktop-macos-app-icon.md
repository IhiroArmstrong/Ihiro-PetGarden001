---
ledger: macOS 正式应用图标 build/icon.icns（首页左上角两手做心形 Logo）
kind: progress
status: 跟进中
updated: 2026-12-22
---

# feat/desktop-macos-app-icon

状态：**跟进中**（未标已验；仅在 Linux 上校验 `.icns` 结构与各尺寸 PNG，未在 macOS 真机 / Dock 上查看打包后的应用图标）。基线 `origin/develop` `0830bd915`。

## 背景

Armstrong 于 2026-12-22 拍板：直接用首页左上角「两手做心形」矢量 Logo `focus-tiger/public/brand/logo-hands-sage.svg` 作为正式 macOS 应用图标。此前 `focus-tiger/desktop/build/` 不存在，打包产物会使用 Electron 默认图标。

Armstrong 随后预览了首版 60% 比例的图标：认可外圈约 10% 的苹果标准透明边距和暖纸米白底色，要求把 squircle 内的绿色双手心形放大到约 76% 宽度，使其更饱满醒目。本版按此重新生成。

## 改动

- 新增 `focus-tiger/desktop/build/icon.icns`（约 237 KB），单一矢量源为 `focus-tiger/public/brand/logo-hands-sage.svg`（`viewBox="0 0 568.82 383.57"`，单个 `fill="#3B5547"` 路径，未改动原文件）。
- 新增 `focus-tiger/desktop/build/macAppIconAsset.test.js`：校验 `.icns` 结构与各尺寸 PNG。
- **未改** `focus-tiger/desktop/package.json`：electron-builder 默认 `directories.buildResources = "build"`，mac 目标默认读取 `build/icon.icns`，因此无需额外配置。

## 构图（Apple macOS HIG）

- 画布 1024×1024，RGBA 透明底；约 10% 透明外边距，主体为居中的 824×824 区域（x=100, y=100）。
- 主体为超椭圆（superellipse，n=5）连续圆角 squircle，接近 Apple 图标轮廓。
- 底色为 Samatia 暖纸米白，自上而下 `#F7F3EA` → `#EFE8DA` 轻微渐变，上部叠一层很淡的白色高光。
- 下方柔和投影（`#201C16`，约 16% 不透明度，向下偏移并模糊），边缘有 2px 外发丝线（`rgba(120,108,92,0.16)`）与内侧白色高光描边，使图标在浅色与深色 Dock 上都能看清边界。
- 心形双手标志按原比例居中，宽度约为 tile 的 76%（约 626×423 px，按 Armstrong 预览意见从首版 60% 放大），左右各留约 99 px 呼吸空间，未触及 squircle 边缘；在 16/32 px 小尺寸下仍可辨认。
- 渲染：Playwright Chromium 直接从矢量在每个目标尺寸栅格化（透明背景），不是从 1024 缩小。

## .icns 内容

头部：4 字节 ASCII `icns` + 4 字节大端总长度。包含 11 个 PNG 块：

| OSType | 尺寸 | 用途 |
| --- | --- | --- |
| `icp4` | 16×16 | 标准 |
| `icp5` | 32×32 | 标准 |
| `icp6` | 64×64 | 标准 |
| `ic07` | 128×128 | 标准 |
| `ic08` | 256×256 | 标准 |
| `ic09` | 512×512 | 标准 |
| `ic10` | 1024×1024 | 512@2x |
| `ic11` | 32×32 | 16@2x |
| `ic12` | 64×64 | 32@2x |
| `ic13` | 256×256 | 128@2x |
| `ic14` | 512×512 | 256@2x |

## 单测

- `desktop/build/macAppIconAsset.test.js`（5 条）：文件存在且非空；魔数 `icns`；头部长度等于文件字节数；逐块遍历无截断/尾部多余字节；11 个必需块各只出现一次、以 PNG 签名开头、IHDR 宽高等于对应尺寸、以 IEND 结束；`ic10` 为 1024×1024。未使用 `t.skip` 或 `mock.module`。

## 待确认

- 打包后的真实 Dock / Finder 观感需在 macOS 本机打包后查看；76% 版本的预览图待 Armstrong 再次确认。
