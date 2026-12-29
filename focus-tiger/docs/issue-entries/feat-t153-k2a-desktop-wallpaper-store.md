---
ledger: T153-K2a Quiet Wisdom Cards：桌面壁纸持久化与 Finder 优雅回落模块
kind: progress
status: 跟进中
updated: 2026-12-29
---

# T153-K2a Quiet Wisdom Cards 桌面壁纸持久化与 Finder 回落（2026-12-29，Asia/Shanghai）

分支 feat/t153-k2a-desktop-wallpaper-store，基线 origin/develop @ dbaa3861d0b80110fb3033fae556b3297ebf1288。纯新增；未接入主进程，未推送，未开 PR，未标已验。

## 内容

- focus-tiger/desktop/wallpaperStore/wallpaperStore.js：ESM，仅使用 Node 内置模块。将 PNG 保存到 `<userDataDir>/wallpapers`。
- 校验 8 字节 PNG 签名、数据块结构与 CRC；默认上限 16 MiB，可通过 maxBytes 覆盖。Buffer、Uint8Array 与 base64 PNG data URL 使用同一校验，非法输入在接触磁盘前拒绝。
- 文件名固定为 samatia-quiet-wisdom-<毫秒时间戳>.png，同毫秒冲突时追加序号；拒绝路径穿越、空字节和非 PNG 的调用方文件名。
- 先独占写入同目录临时文件，再 rename 为最终文件；失败时清理临时文件。文件权限 0600。
- 可选 maxFiles：只删除本模块生成的最旧壁纸，保留刚保存的文件，不删除无关文件或符号链接。
- applyOrRevealWallpaper 优先调用注入的原生 setter；不可用、返回失败或抛错时调用注入的 showItemInFolder。模块不启动任何进程，不使用系统自动化脚本。

## 给 T153-K2b 的接口

- createWallpaperStore({ userDataDir, maxFiles, maxBytes, fs, clock, nativeSetter, showItemInFolder })
- saveWallpaperPng({ userDataDir, data, filename, filenameHint, ... })
- applyOrRevealWallpaper({ filePath, wallpapersDir, nativeSetter, showItemInFolder })
- T153-K2b 需将 wallpaperStore/wallpaperStore.js（不含测试）加入 build.files，接入主进程 IPC，并按需接入 NSWorkspace 原生 setter。

## 验证

- Node v24.24.0 与 v20.20.2 定向单测均为 29/29 通过。

## 原始需求对照

需求原文：「T153-K2a（Quiet Wisdom Cards · 桌面壁纸持久化与 Finder 优雅回落模块，纯新增不改已有文件）」。本刀仅完成存储与回落模块及单测；打包白名单、主进程接线与 macOS 真机验证尚待 T153-K2b，合入后仍需反向核对。
