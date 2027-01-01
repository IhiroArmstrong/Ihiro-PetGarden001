# T119 · 自定义仪式分享页、导入与直链（Custom Ritual Share & Receive） Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-20` – `2026-12-26`，共 12 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t119-custom-ritual-share-and-import.md`
> **关联 Epic**：`待核对（自定义仪式线）`

---

## 1. 目标

支持用户将自定义练习仪式通过 Cloudflare Worker 生成分享短链与网页预览，并支持单行/换行分享文本导入与直启练习。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `d46221846`（2026-12-26）：fix(t119): accept share text whose newline was flattened to a space (#2605)
- `23312383d`（2026-12-25）：feat(t119): add twinsology.com backlink to custom ritual share text and preview card (#2599)
- `4d46ffc7a`（2026-12-21）：Merge pull request #2342 from IhiroArmstrong/fix/t119-2c-preview-begin-btn-and-placeholder
- `43e694d1f`（2026-12-20）：Merge pull request #2335 from IhiroArmstrong/feat/t119-custom-ritual-share-receive
- `d3bcfd7e7`（2026-12-20）：feat(T119): custom ritual share preview, import & desktop deep-link (knife 2c)
- `5ea9cb1de`（2026-12-20）：Merge pull request #2327 from IhiroArmstrong/feat/t119-custom-ritual-share-app-export
- `a77c1d082`（2026-12-20）：Merge remote-tracking branch 'origin/develop' into feat/t119-custom-ritual-share-app-export
- `1946dcf5c`（2026-12-20）：feat(T119): app export, short-link share, and revoke for custom rituals (knife 2b)
- `231828c7f`（2026-12-20）：Merge pull request #2317 from IhiroArmstrong/feat/t119-custom-ritual-share-worker
- `82335788f`（2026-12-20）：feat(T119): custom ritual share worker allowlist and KV (knife 2a)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/desktop/ipcGuard.js`
- `focus-tiger/desktop/main.js`
- `focus-tiger/desktop/practiceDeepLinkDispatch.js`
- `focus-tiger/docs/issue-entries/feat-t119-share-site-backlink.md`
- `focus-tiger/docs/issue-entries/fix-t119-share-single-line-paste.md`
- `focus-tiger/docs/task-entries/custom-rituals.md`
- `focus-tiger/docs/tracker-entries/feat-t119-custom-ritual-share-receive.md`
- `focus-tiger/e2e/custom-rituals.spec.js`
- `focus-tiger/src/core/cloudApiClient.js`
- `focus-tiger/src/core/customRitual/customRitualShareClient.js`
- `focus-tiger/src/core/customRitual/customRitualShareClient.test.js`
- `focus-tiger/src/core/customRitual/customRitualSharePayload.js`
- `focus-tiger/src/core/customRitual/customRitualShareReceive.js`
- `focus-tiger/src/core/customRitual/customRitualShareReceive.test.js`
- `focus-tiger/src/core/customRitual/customRitualShareSiteBacklink.js`
- `focus-tiger/src/core/customRitual/customRitualShareSiteBacklink.test.js`
- `focus-tiger/src/core/practiceDeepLinkDesktopDispatch.test.js`
- `focus-tiger/src/locales/slices/custom-rituals-library.json`
- `focus-tiger/src/ui/CustomRitualsLibraryPanelUI.js`
- `focus-tiger/src/ui/CustomRitualsLibraryPanelUI.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
