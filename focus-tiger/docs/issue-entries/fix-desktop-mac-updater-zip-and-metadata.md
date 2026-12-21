---
ledger: F-157 · 苹果 DMG 发布准备 · macOS 自动更新缺少 zip 与 latest-mac.yml
kind: progress
status: 跟进中
updated: 2026-12-21
---

# fix/desktop-mac-updater-zip-and-metadata

## 核查（基线 origin/develop 592c9302f）

- `desktop/package.json`：`build.mac.target` 只有 `dmg`（arm64）；没有 `build.publish`，也没有 `repository` 字段。electron-builder `^26.0.12`，electron-updater `^6.8.9`。
- `desktop/scripts/pack.js`：对客包 `electron-builder --mac dmg --arm64`；试包先 `--mac dir --arm64`，再 `--mac dmg --arm64 --prepackaged release/mac-arm64/Samatia.app`。命令行指定 `dmg`，不会产出 zip。
- `notarizePrepDmg.js`：只提交 `findReleaseDmg` 找到的 DMG 公证。
- `staplePrepArtifacts.js`：只对 DMG 与 `.app` 贴票。
- `runPrepSignNotarizeStaple.js`：pack:prep → notarize:prep → staple:prep → 探针，没有任何 zip / yml 步骤。
- 文档 `t95-desktop-release-week-checklist.md` §3.2 与 `t95-prep-update-e2e-rehearsal.md` §4 原写「yml 指向的 DMG」「上传 DMG + latest-mac.yml」。

## 结论：确实缺

- electron-updater 6.8.9 `MacUpdater` 用 `findFile(files, "zip", ["pkg","dmg"])` 选更新包，没有 zip 就抛 `ERR_UPDATER_ZIP_FILE_NOT_FOUND`。
- electron-builder 26 的 `PublishManager.getPublishConfigsForUpdateInfo`：没有 publish 配置时只在能识别 GitHub 仓库时才写更新清单。本仓 projectDir 是 `desktop/`，`desktop/.git/config` 不存在，三个 package.json 都没有 `repository`，所以 `latest-mac.yml` 不会生成。

## 本支修法

- `desktop/package.json`：`build.mac.target` 增加 `zip`（arm64），声明自动更新产物；新增脚本 `updater:prep`。
- `pack.js` 不改：仍只打 dmg，避免在贴票前生成 zip。
- 新增 `desktop/scripts/macUpdaterArtifacts.js`（纯函数：builder 参数、配置检查、latest-mac.yml 生成/解析/校验）与 `desktop/scripts/buildMacUpdaterArtifacts.js`（macOS：`electron-builder --mac zip --arm64 --prepackaged <已贴票 .app> --publish never`；若 latest-mac.yml 缺失或 sha512 不匹配，则按 app 的 `CFBundleShortVersionString` 与 zip 的 sha512 写出；最后校验）。`--prepackaged` 不会重新签名，贴票保留。
- `staplePrepArtifacts.js`：贴票与签名记录成功后调用上述脚本；`FT_PREP_SKIP_UPDATER_ARTIFACTS=1` 可跳过。zip 不能贴票，票在 zip 内的 `.app` 里。
- 两份 T95 文档改为：贴票后生成 zip + latest-mac.yml，上传 zip、zip blockmap、latest-mac.yml（DMG 供首次安装），yml 的 files 必须含 zip。
- 新增 `desktop/macUpdaterArtifacts.test.js`（9 例）。

## 仍须（Mac 本机）

- 在 Mac 上跑 `npm run prep:sign-notarize-staple`，确认 `release/` 出现 `*-mac*.zip`、`.zip.blockmap`、`latest-mac.yml`，zip 内 `.app` 通过 `stapler validate` / `spctl`。
- 上传 /prep/ 后按彩排清单跑 V_low → V_high 自动更新。
- 不标已验。
