# feat/audio-replace-with-licensed-10-tracks-1230v001

- **日期**：2026-12-30
- **Base**：`origin/develop @ 50dfe484e610d6fc185feb4a444cf5e7a5705d25`
- **分支**：`feat/audio-replace-with-licensed-10-tracks-1230v001`
- **目标**：使用 Armstrong（Twinsology / Samatia）正版自备 10 首练习配乐（`系统各种练习的配乐1230V001/`）彻底替换仓库旧 12 首 YouTube Audio Library 背景音及官网 3 段试听，清零商用版权隐患并大幅减重。

## 变更摘要

1. **音频转码与旧曲清零（`focus-tiger/public/audio/ambient/`）**
   - 彻底删除全部 12 首旧 YouTube Audio Library `.mp3`（原合计 **187.77 MiB / 196,888,662 bytes**）。
   - 将 `系统各种练习的配乐1230V001/` 全部 10 个 `.m4a` 以双遍 `loudnorm`（目标 `I=-19:TP=-1.5:LRA=11`）转码为 **44.1 kHz / 立体声 / 128 kbps MP3**，全部实测综合响度 **-19.43 ～ -19.45 LUFS**、峰值 **-6.7 ～ -8.4 dB**（零削波），合计 **28.00 MiB（29,358,716 bytes）**，总体积减少 **85.1%（-159.77 MiB）**。
   - 保留 `focus-tiger/public/audio/cues/` 的 3 个 Pixabay 提示音与远程引导冥想 m4a 不动。

2. **曲库精简（12 → 10，5 免费 + 5 会员）与旧偏好兼容**
   - 更新 `AMBIENT_TRACKS`（`AmbientSoundscapeController.js`）、`ambientEntitlement.js`、`ritualRecipeAssets.js`、`officialSittingTemplates.js`、`orientationHomeDefaults.js`、`customRitualSharePayload.js` 与 Cloud `customRitualShare.ts`。
   - 新增 `LEGACY_AMBIENT_TRACK_ID_MAP` 与 `normalizeAmbientTrackId()`，在 `normalizeAmbientPref()` / `setTrack()` / `playTrackEphemeral()` / `startDeepAudition()` 中将老用户本机 `localStorage` 里的旧 trackId（如 `singing-bowl`、`dreamland`、`the-inner-sound` 等）温和映射到对应新版正版曲目，避免升级后 404 或静默失效。
   - 新增 locale 切片 `focus-tiger/src/locales/slices/ambient-licensed-10-tracks.json`（EN/JA/ZH 齐全，EN 零宗教词，未碰冻结主 JSON，未提交 `localeSliceModules.js`）。

3. **官网 3 段试听与版权文档清零旧署名**
   - 从 `morning-stillness.mp3`、`extended-exhale-flute.mp3`、`morning-clarity.mp3` 各裁剪 23 秒（1.5s 淡入 + 2s 淡出、44.1 kHz / 立体声 / 96 kbps，单段 **270.3 KiB**、共 **811.0 KiB**）替换 `marketing-site/assets/audio/`。
   - 同步更新 `marketing-site/ambient-preview.js`、`index.html`、`ja.html`、`check-site-deploy-preflight.mjs`、`ambient-preview.test.js`、`focus-tiger/public/audio/ambient/ATTRIBUTION.md` 与 `focus-tiger/docs/THIRD_PARTY_AUDIO_LICENSES.md`，彻底清零 YouTube Audio Library / Jesse Gallagher / Reed Mathis / Kevin MacLeod / Aakash Gandhi 署名残留。

## 10 首正版曲目映射表

| # | 原 `.m4a` 文件 | 新 `.mp3` 文件 | Track ID | 档位 | 时长 | 体积 | LUFS / 峰值 |
|---|---|---|---|---|---:|---:|---|
| 1 | `4分10秒-晨光-Day-5min--Morning Stillness.m4a` | `morning-stillness.mp3` | `morning-stillness`（默认） | Free | 4:10 | 3.82 MiB | -19.44 / -6.8 dB |
| 2 | `比较轻松轻快的-Day × 3 min--Morning Clarity.m4a` | `morning-clarity.mp3` | `morning-clarity` | Free | 3:07 | 2.85 MiB | -19.45 / -7.5 dB |
| 3 | `1分33秒-Day-One Minute Zen.m4a` | `one-minute-stillness.mp3` | `one-minute-stillness` | Free | 1:33 | 1.42 MiB | -19.43 / -7.6 dB |
| 4 | `可以的-2分40秒-Box Breathing Cadence--Breathing In.m4a` | `box-breathing-cadence.mp3` | `box-breathing-cadence` | Free | 2:40 | 2.44 MiB | -19.45 / -8.4 dB |
| 5 | `4分钟的-挺好-略带吹箫的-Extended Exhale Release--Breath Between Notes-2.m4a` | `extended-exhale-flute.mp3` | `extended-exhale-flute` | Free | 4:00 | 3.66 MiB | -19.44 / -8.3 dB |
| 6 | `接近4分钟-晨光-Day-5min--Morning Stillness-2.m4a` | `morning-stillness-ii.mp3` | `morning-stillness-ii` | Deep | 3:52 | 3.55 MiB | -19.44 / -8.2 dB |
| 7 | `比较轻快的-Day × 3 min--Morning Clarity-2.m4a` | `morning-clarity-ii.mp3` | `morning-clarity-ii` | Deep | 2:49 | 2.58 MiB | -19.44 / -6.7 dB |
| 8 | `1分25秒-Day-One Minute Zen-2.m4a` | `one-minute-stillness-ii.mp3` | `one-minute-stillness-ii` | Deep | 1:25 | 1.30 MiB | -19.45 / -7.2 dB |
| 9 | `还可以-三分钟-Box Breathing Cadence--Breathing In-2.m4a` | `box-breathing-cadence-ii.mp3` | `box-breathing-cadence-ii` | Deep | 2:59 | 2.73 MiB | -19.44 / -7.0 dB |
| 10 | `4分钟的-都挺好-Extended Exhale Release--Breath Between Notes.m4a` | `extended-exhale-release.mp3` | `extended-exhale-release` | Deep | 4:00 | 3.66 MiB | -19.44 / -8.4 dB |
