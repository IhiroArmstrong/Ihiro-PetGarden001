# PWA / 主屏幕图标

**状态：已入库（2026-08-08）**；**2026-12-02** 换为 **hands sage** 方标（母版 `marketing-site/brand/logo-hands-sage-square-1024.png`）。底 **`#e8e6e1`** 与 `manifest` 一致；`maskable` 用 **20%** 安全边距。路径与 `manifest.webmanifest` / `index.html` 对齐。

| 文件 | 尺寸 | 用途 |
|---|---|---|
| `pwa-192.png` | 192×192 PNG | Manifest `purpose: any` |
| `pwa-512.png` | 512×512 PNG | Manifest `purpose: any` |
| `pwa-maskable-512.png` | 512×512 PNG | Manifest `purpose: maskable` |
| `apple-touch-icon.png` | 180×180 PNG | iOS 主屏幕 |

人工验收：Android Chrome + iOS Safari「添加到主屏幕」→ 见 TEST_TRACKER「PWA · Add to Home Screen」。

非本清单：`icon-sit-with-yin.png` / `icon-quick-start.png` / `icon-honesty-checkin.png` 是 UI 功能图腾，**不是** App 主屏幕图标。
