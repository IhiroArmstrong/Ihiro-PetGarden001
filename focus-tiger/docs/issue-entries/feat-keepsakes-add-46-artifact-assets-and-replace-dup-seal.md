---
ledger: R1.x #27 预入库 45 张珍藏素材 + 替换重复方章 yin-badge-square-gold-on-silver-alt
kind: progress
status: 待合入
updated: 2026-12-27
---

# feat/keepsakes-add-46-artifact-assets-and-replace-dup-seal

分支 `feat/keepsakes-add-46-artifact-assets-and-replace-dup-seal`，基线 `origin/develop` @ `7c70df78c`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

R1.x `#27` 个人成长可扩展徽章 / 珍藏序列素材预入库。Armstrong 已拍板按 46 张满编入库（含修好后的 `14 5860`）：

- 45 张新珍藏素材落入新目录 `focus-tiger/public/ui/support/keepsake-artifacts/`；
- 1 张镂空银错金圆盘（源编号 `7198`）原地覆盖 `focus-tiger/public/ui/support/yin-badges/yin-badge-square-gold-on-silver-alt.png`，消除它与 `yin-badge-square-gold-on-silver.png` 字节完全重复的问题。文件名不变，`tipKindnessBadges.js` 零改动兼容。

本单只入库素材，不挂接任何业务代码。

## 规格

- 46 张均为 `1024×1024` 8-bit RGBA（PNG 签名合法、IHDR bit depth 8、color type 6）透明底 PNG，已去水印、抠透明底。
- 目标文件与源文件逐字节一致（sha256 相同）。
- 新文件名统一纯 ASCII kebab-case：`keepsake-artifact-<序号两位>-<源 4 位编号>.png`，无中文、无空格、无重名。
- 排序：`processed/` 全部 23 张按文件名排序为 01–23；`processed-part2/` 去掉 `7198` 后其余 22 张按文件名排序为 24–45。

## 替换核对

| 文件 | 替换前 sha256 | 替换后 sha256 |
|---|---|---|
| `yin-badges/yin-badge-square-gold-on-silver.png` | `c9e032ae112f9b45f130888e933ecd3fad3302904669b8b0c7d9efd2ec6fe6a7` | `c9e032ae112f9b45f130888e933ecd3fad3302904669b8b0c7d9efd2ec6fe6a7`（未改） |
| `yin-badges/yin-badge-square-gold-on-silver-alt.png` | `c9e032ae112f9b45f130888e933ecd3fad3302904669b8b0c7d9efd2ec6fe6a7`（与上一行相同，重复） | `1290cb3bb6365f7d315f0a581ccf71d371fa8bab6883e593bfa42c14f823eeee`（= 源 `7198`） |

`mustard-seed-seal/`（青瓷鼎纪念印专用目录）未触碰；`yin-medallion-supreme-gold.png` / `yin-medallion-supreme-silver.png` 未触碰。

## 46 张映射

| 序号 | 来源目录 | 原文件名 | 仓内目标路径 | 4 位编号 | 字节数 |
|---|---|---|---|---|---|
| 01 | `processed/` | `jimeng-2026-09-17-1418-去掉背景，改成 金质 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-01-1418.png` | 1418 | 1469106 |
| 02 | `processed/` | `jimeng-2026-09-17-1734-去掉背景，改成 银错金 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-02-1734.png` | 1734 | 1684681 |
| 03 | `processed/` | `jimeng-2026-09-17-1912-去掉背景，前景这个 东西 改成 银错金 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-03-1912.png` | 1912 | 1053733 |
| 04 | `processed/` | `jimeng-2026-09-17-2063-改成 银错金 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-04-2063.png` | 2063 | 1663022 |
| 05 | `processed/` | `jimeng-2026-09-17-2168-改成 银错金 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-05-2168.png` | 2168 | 1236826 |
| 06 | `processed/` | `jimeng-2026-09-17-2473-去掉背景，改成 金质 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-06-2473.png` | 2473 | 899793 |
| 07 | `processed/` | `jimeng-2026-09-17-2540-去掉背景，改成 金质 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-07-2540.png` | 2540 | 955054 |
| 08 | `processed/` | `jimeng-2026-09-17-3711-去掉背景，前景这个 东西 改成 金质 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-08-3711.png` | 3711 | 1553932 |
| 09 | `processed/` | `jimeng-2026-09-17-3986-去掉背景，前景这个 东西 改成 金质 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-09-3986.png` | 3986 | 1326425 |
| 10 | `processed/` | `jimeng-2026-09-17-4742-去掉背景，改成 金质 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-10-4742.png` | 4742 | 1380623 |
| 11 | `processed/` | `jimeng-2026-09-17-5050-去掉背景，改成 金质 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-11-5050.png` | 5050 | 929443 |
| 12 | `processed/` | `jimeng-2026-09-17-5382-去掉背景，改成 金质 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-12-5382.png` | 5382 | 1177625 |
| 13 | `processed/` | `jimeng-2026-09-17-5712-去掉背景，前景这个 东西 改成 金质 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-13-5712.png` | 5712 | 1334535 |
| 14 | `processed/` | `jimeng-2026-09-17-5860-去掉背景，改成 银错金 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-14-5860.png` | 5860 | 1301405 |
| 15 | `processed/` | `jimeng-2026-09-17-6404-去掉背景，改成 银错金 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-15-6404.png` | 6404 | 1157984 |
| 16 | `processed/` | `jimeng-2026-09-17-6436-去掉背景，改成 金质 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-16-6436.png` | 6436 | 1132153 |
| 17 | `processed/` | `jimeng-2026-09-17-6512-去掉背景，改成 金质 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-17-6512.png` | 6512 | 721429 |
| 18 | `processed/` | `jimeng-2026-09-17-6533-去掉背景，前景这个 东西 改成 银错金 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-18-6533.png` | 6533 | 1428008 |
| 19 | `processed/` | `jimeng-2026-09-17-6852-去掉背景，前景这个 东西 改成 金质 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-19-6852.png` | 6852 | 832738 |
| 20 | `processed/` | `jimeng-2026-09-17-6927-改成 银错金 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-20-6927.png` | 6927 | 1460047 |
| 21 | `processed/` | `jimeng-2026-09-17-7118-去掉背景，改成 银错金 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-21-7118.png` | 7118 | 797652 |
| 22 | `processed/` | `jimeng-2026-09-17-8556-去掉背景，改成 铜错金 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-22-8556.png` | 8556 | 1305610 |
| 23 | `processed/` | `jimeng-2026-09-17-8571-改成 银错金 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-23-8571.png` | 8571 | 1648953 |
| 24 | `processed-part2/` | `01-jimeng-2026-09-17-8892-去掉背景，改成 金质 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-24-8892.png` | 8892 | 1021223 |
| 25 | `processed-part2/` | `02-jimeng-2026-09-17-9290-改成 银错金 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-25-9290.png` | 9290 | 1025993 |
| 26 | `processed-part2/` | `03-jimeng-2026-09-17-9488-改成 银错金 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-26-9488.png` | 9488 | 1643838 |
| 27 | `processed-part2/` | `04-jimeng-2026-09-17-9519-去掉背景，改成 金质 的。.png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-27-9519.png` | 9519 | 1220371 |
| 28 | `processed-part2/` | `05-jimeng-2026-09-29-1533-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错银纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-28-1533.png` | 1533 | 1333003 |
| 29 | `processed-part2/` | `06-jimeng-2026-09-29-1822-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错银纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-29-1822.png` | 1822 | 1573528 |
| 30 | `processed-part2/` | `07-jimeng-2026-09-29-2794-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错金纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-30-2794.png` | 2794 | 1138153 |
| 31 | `processed-part2/` | `08-jimeng-2026-09-29-3545-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错银纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-31-3545.png` | 3545 | 1060065 |
| 32 | `processed-part2/` | `09-jimeng-2026-09-29-3743-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错银纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-32-3743.png` | 3743 | 1088697 |
| 33 | `processed-part2/` | `10-jimeng-2026-09-29-4559-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错银纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-33-4559.png` | 4559 | 1123481 |
| 34 | `processed-part2/` | `11-jimeng-2026-09-29-4570-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错银纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-34-4570.png` | 4570 | 1541857 |
| 35 | `processed-part2/` | `12-jimeng-2026-09-29-5884-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错银纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-35-5884.png` | 5884 | 1661324 |
| 36 | `processed-part2/` | `13-jimeng-2026-09-29-5965-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错金纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-36-5965.png` | 5965 | 1292105 |
| 37 | `processed-part2/` | `14-jimeng-2026-09-29-6549-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错金纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-37-6549.png` | 6549 | 1160148 |
| 38 | `processed-part2/` | `15-jimeng-2026-09-29-6827-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错银纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-38-6827.png` | 6827 | 1409267 |
| 39 | `processed-part2/` | `16-jimeng-2026-09-29-7023-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错金纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-39-7023.png` | 7023 | 1226156 |
| 40 | `processed-part2/` | `17-jimeng-2026-09-29-7507-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错金纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-40-7507.png` | 7507 | 1111247 |
| 41 | `processed-part2/` | `18-jimeng-2026-09-29-7684-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错金纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-41-7684.png` | 7684 | 1513354 |
| 42 | `processed-part2/` | `19-jimeng-2026-09-29-7940-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错金纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-42-7940.png` | 7940 | 1134142 |
| 43 | `processed-part2/` | `20-jimeng-2026-09-29-8206-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错金纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-43-8206.png` | 8206 | 1567788 |
| 44 | `processed-part2/` | `21-jimeng-2026-09-29-9175-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错银纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-44-9175.png` | 9175 | 1047920 |
| 45 | `processed-part2/` | `22-jimeng-2026-09-29-9430-去掉背景，前景这个 东西 保持 原本纹饰基本线条轮廓、改成 古代 带错金纹饰的 ....png` | `focus-tiger/public/ui/support/keepsake-artifacts/keepsake-artifact-45-9430.png` | 9430 | 927062 |
| 替换 | `processed-part2/` | `23-代替那个方章的-jimeng-2026-09-17-7198-去掉背景，前景这个 东西 改成 银错金 的。.png` | `focus-tiger/public/ui/support/yin-badges/yin-badge-square-gold-on-silver-alt.png` | 7198 | 1976611 |

## 边界

- 不改 `focus-tiger/src/`、`desktop/`、`cloud/`，不改任何 locale 文件、`localeSliceModules.js`、`ISSUE_LEDGER.md`。
- `ASSET_INVENTORY.md` 未更新：`docs:check` 未要求登记，且新目录暂未接线；待后续接线时再登记。

## 验证

- 逐张校验 46 张目标 PNG 的签名、尺寸、位深、颜色类型，并与源文件 sha256 比对，全部一致。
- `tipKindnessBadges.test.js` 等定向单测与 `docs:check`、`rules:doc-check`、`copyright:header-check`、`bundle:pack` 门禁见出包回执。
