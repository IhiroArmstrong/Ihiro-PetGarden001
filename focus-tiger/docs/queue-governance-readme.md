# 队列文档治理（防 PR 冲突）

> 索引：`RULES_INDEX.md` → `queue-governance` · 门禁：`npm run queue:check`（并入 `docs:check`）  
> 配套：[`CONFIDE_WORKING_AGREEMENT.md`](./CONFIDE_WORKING_AGREEMENT.md) §3 · [`TEST_TRACKER.md`](./TEST_TRACKER.md)「拼装触发」  
> 问题账本新行：[`ISSUE_LEDGER.md`](./ISSUE_LEDGER.md) + [`issue-entries/`](./issue-entries/readme.md)；条文 [`.cursor/rules/focus-tiger-issue-ledger.mdc`](../../.cursor/rules/focus-tiger-issue-ledger.mdc)（`RULES_INDEX` → `issue-ledger`）。

## 热点文件（全队账本）

并行功能 PR **禁止**改动下列文件（CI 会红）：

| 文件 | 用途 |
|---|---|
| [`GLOSSARY.md`](./GLOSSARY.md) | T 代号、风险、代号对照 |
| [`SCHEDULING_GLOSSARY.md`](./SCHEDULING_GLOSSARY.md) §1 | **队列行 SSOT**（P1/P2/槽位） |
| [`CONFIDE_NOW.md`](./CONFIDE_NOW.md) | 倾诉现行一页 |
| [`CONFIDE_REVIEW_ONE_PAGER.md`](./CONFIDE_REVIEW_ONE_PAGER.md) | 复核一页纸 |

修订历史写在 [`GLOSSARY_CHANGELOG.md`](./GLOSSARY_CHANGELOG.md) / [`SCHEDULING_CHANGELOG.md`](./SCHEDULING_CHANGELOG.md)，**不要**再在主文件末尾堆 changelog 表。

## 实现会话（功能 / fix 旁支）

1. **只读**上表；列队前 `Read` `GLOSSARY.md` + `SCHEDULING_GLOSSARY.md` §1，**不要 commit 改动**。  
2. 关单时在 **PR 描述**写：T 号、状态、PR 号、是否已合 develop——不要顺手「同步术语表」。  
3. 新 T 号、改槽位、改 Confide 日历：登记到 PO / 治理会话，由 **独立 `docs/*` PR** 更新热点（可打 `type:process`）。

## 治理 PR（允许改热点）

- **仅**改热点 + 本 readme + changelog + 相关规则/脚本/WORKFLOW 的 PR 可以通过 `queue:check`。与队列同批登记 **T56** 时，允许同 PR 改 `CO_PRACTICE_POSITIONING.md`、`PRODUCT_POSITIONING.md`、`COMPANION_CONTRACT.md`；登记 **T61** 时允许同 PR 改 [`late-night-behavior-inventory.md`](./late-night-behavior-inventory.md) 与对应 task-entries / Brief 骨架；登记 **T63 / T64 / T65** 时允许同 PR 改对应 Brief / task-entries 与 `CO_PRACTICE_POSITIONING.md`；登记 **T66**（心念流 nebula）时允许同 PR 改 [`task-mindflow-nebula-v0.md`](./task-briefs/task-mindflow-nebula-v0.md) 与 `t66-mindflow-nebula-v0` task-entries / tracker；登记 **T67**（共修接合账）时允许同 PR 改 [`CO_PRACTICE_GIFT_ART.md`](./CO_PRACTICE_GIFT_ART.md) 与接合账 Brief / task-entries / tracker；登记 **T68**（共修纪念画发放）时允许同 PR 改发放 Brief / task-entries / tracker 碎片与方向锁 §9；登记 **T69 / T70**（桌面习惯文献对照 / 开桌锚点）时允许同 PR 改 [`desk-habit-literature-inventory.md`](./desk-habit-literature-inventory.md)、[`PRINCIPLES.md`](./PRINCIPLES.md)、`ISSUE_LEDGER.md`、对应 issue-entries / task-entries / tracker / T70 Brief、`CO_PRACTICE_POSITIONING.md`、陪伴契约字面表；登记 **T71 / T72** 时允许同 PR 改 `CO_PRACTICE_POSITIONING.md` §6、[`task-co-practice-ambient-field-t72.md`](./task-briefs/task-co-practice-ambient-field-t72.md) 与 `t71`/`t72` task-entries；登记 **T73**（记住—响应读层）时允许同 PR 改 [`task-remember-respond-read-layer.md`](./task-briefs/task-remember-respond-read-layer.md)、[`pref-state-read-inventory.md`](./pref-state-read-inventory.md) 与对应 task-entries / tracker；登记 **T76**（冷启动静修入口）时允许同 PR 改 [`task-t76-cold-start-quiet-sit.md`](./task-briefs/task-t76-cold-start-quiet-sit.md) 与 `t76` task-entries / tracker（见 `check-queue-governance-docs.js` 白名单）；登记 **T79**（觉察哲思第一例）时允许同 PR 改 [`task-t79-contemplative-inquiry.md`](./task-briefs/task-t79-contemplative-inquiry.md)、`t79` task-entries / tracker、以及 `docs/drafts/koan-parents-before-birth-*` 文案稿；登记 **T80–T86**（研究共修）时允许同 PR 改 [`drafts/co-practice-research-data-pack-v0.1.md`](./drafts/co-practice-research-data-pack-v0.1.md)、[`research/DATA_DICTIONARY.md`](./research/DATA_DICTIONARY.md)、`research-payload.v1.schema.json`、`task-co-practice-research-*.md` Brief、`t80`–`t86` task-entries / tracker 与 `CO_PRACTICE_POSITIONING.md`；登记 **T87 / T77 / T78**（稳定偏好 / 续练位 / Breath·Companion）时允许同 PR 改 [`co-practice-stable-prefs-inventory.md`](./co-practice-stable-prefs-inventory.md)、[`task-co-practice-stable-prefs-l1-l2.md`](./task-briefs/task-co-practice-stable-prefs-l1-l2.md)、`t87`/`t77`/`t78` task-entries / tracker 与 `CO_PRACTICE_POSITIONING.md`；登记 **T88**（引导冥想对外前加固）时允许同 PR 改 [`task-t88-guided-meditation-release-hardening.md`](./task-briefs/task-t88-guided-meditation-release-hardening.md)、`t88` task-entries / tracker、[`guided-meditation-source-inventory.md`](./guided-meditation-source-inventory.md)、[`guided-meditation-media-delivery-spec.md`](./guided-meditation-media-delivery-spec.md)、`scripts/check-guided-meditation-media-host.js` 与测试、以及 `.github/workflows/guided-media-host-release-gate.yml`；登记 **T93 / T94 / T95**（邮箱登录 / 识别率四刀说明 / 电脑壳升级）时允许同 PR 改对应 `task-email-sign-in-p0.md`、`task-v2-recognition-four-knives.md`、`task-t94-knife-3-item-protocol.md`、`task-t95-electron-shell-upgrade.md`、`t93`/`t94`/`t95` task-entries / tracker、`PROCESS.md` 与 B2 发布发现稿；登记 **T96 / T97**（未覆盖语言求助 / 危机标注资质）及 T94 刀序补丁时允许同 PR 改 `task-t96-uncovered-language-help.md`、`task-t97-crisis-annotator-qualification.md`、对应 task-entries / tracker 与 `PROCESS.md`；登记 **T99**（必跑失败机械闸）时允许同 PR 改 husky 钩子、`pr-smoke-path-routes`、入口行数闸报错、玻璃卡可见性读开关、`.github/CODEOWNERS`、PR 模板与 `focus-tiger-pr-smoke-gates.mdc`；登记 **T100**（输出侧刚性闸）时允许同 PR 改 [`task-output-gate-p0.md`](./task-briefs/task-output-gate-p0.md) 与对应 tracker 碎片；登记 **开门 G1–G4**（觉察一句 12/5 四闸，≠ T100 规则类）时允许同 PR 改 `noticing-*` task-entries / tracker、[`first-package-open-gate-v2.md`](./audit/first-package-open-gate-v2.md)、[`NOTICING_ONE_LINE.md`](./NOTICING_ONE_LINE.md)。 登记 **T101–T104**（Mac 生态钩子）时允许同 PR 改 `task-t101-global-sit-hotkey.md`、`task-t102-tray-today-sat.md`、`task-t103-shortcuts-cookbook-close.md`、`task-t104-web-to-dmg-funnel.md`、对应 `t101`–`t104` task-entries / tracker、`ISSUE_LEDGER.md` 与 `issue-entries/docs-mac-ecosystem-hooks-t101-t104.md`。登记 **T105–T108 / T28 色标 / T85 本机帮助感** 时允许同 PR 改 [`PERSONAL_GROWTH_ENGINE.md`](./PERSONAL_GROWTH_ENGINE.md)、`PRINCIPLES.md`、`PRACTICE_PAPER.md`、对应 Brief / task-entries / tracker / issue-entries、以及首包开门门禁页。登记 **T111**（冒烟每文件新开 Chromium）时允许同 PR 改 [`task-t111-smoke-per-file-chromium.md`](./task-briefs/task-t111-smoke-per-file-chromium.md)、对照证据 [`smoke-same-process-chromium-hang.md`](./audit/findings/2026-12-06/smoke-same-process-chromium-hang.md)、`t111` / `t107` task-entries、tracker / issue-entries、以及 [`PR_SMOKE_FAILURE_CLASSES.md`](./PR_SMOKE_FAILURE_CLASSES.md)。登记 **T112–T117**（通知家族 · Epic 脉搏 2026-12-15）时允许同 PR 改 [`issue-entries/docs-epic-pulse-2026-12-15.md`](./issue-entries/docs-epic-pulse-2026-12-15.md)、[`planning/complete-feature-list-2026-12-15.md`](./planning/complete-feature-list-2026-12-15.md)、[`EPIC_COVERAGE_AUDIT.md`](./EPIC_COVERAGE_AUDIT.md)、[`planning/task-lines-issue-map.md`](./planning/task-lines-issue-map.md)、Phase 2 文档对齐（[`HOME_LAYOUT.md`](./HOME_LAYOUT.md)、[`task-home-layout-phase2.md`](./task-briefs/task-home-layout-phase2.md)）、以及 [`task-t112-notifications-brief.md`](./task-briefs/task-t112-notifications-brief.md)、[`task-t116-system-maint-brief.md`](./task-briefs/task-t116-system-maint-brief.md)。
- `docs:check` 会按当天日期重写 [`kb-live-gap-audit.md`](./kb-live-gap-audit.md) 机器块日期；该文件允许与治理 PR 同批，避免挡队列更新。  
- 合并前：`git fetch origin develop && git merge origin/develop`，一次性对齐语义（T 已合 / 立即做 / 旁支保留行）。  
- 队列行：**先改 `SCHEDULING_GLOSSARY.md` §1**，再在同 PR 同步 `GLOSSARY.md`「当前任务」表（含风险列）。
- **电脑版十二条对照**（`GLOSSARY.md` 专节，对照号 1–12）：只许改状态 / 执行序附注，**禁止删行或把 12 行缩成更少**。T38–T49 对应该 12 行。

- **T97 过关线（2026-11-10）**：与术语表同批时，还可改已列入白名单的 T97 Brief、task-entry、四刀说明、`RISK_REGISTER.md`、`PROCESS.md`，以及 `issue-entries/docs-gov-t97-pass-line.md`、`tracker-entries/docs-gov-t97-pass-line.md`。不改产品运行时。
- **首包隐私与术语对齐（2026-11-12）**：与术语表同批时，允许改 [`PRIVACY_NOTICE.md`](./PRIVACY_NOTICE.md)、[`audit/first-package-written-risk-acceptance.md`](./audit/first-package-written-risk-acceptance.md) 与对应 tracker 碎片。不改产品运行时。

## 批量消冲突（develop 刚合入队列变更后）

```bash
cd focus-tiger && ./scripts/batch-merge-develop-open-prs.sh
```

脚本会对 `mergeable=CONFLICTING` 的 open PR 尝试 `merge origin/develop`。若冲突**仅**在 `docs:sync` 机器块（清单与 `scripts/docs-sync.js` 的 `DOCS_SYNC_MACHINE_BLOCK_PATHS` 一致，常见为 `kb-live-gap-audit.md` 日期/行数戳），脚本会 **保留 `origin/develop` 版本** 并完成 merge、push。若仍有 `GLOSSARY` / `SCHEDULING` / `CONFIDE_*` 或其它文件冲突，会 **中止** 并列出分支，须按治理 PR 口径手工对齐后 push。机器块策略与产品枢纽并行纪律见 [`WORKFLOW.md`](../../WORKFLOW.md)「并行枢纽 PR 与冒烟纪律（硬闸 · N18）」第 5 条。

## 观察期后的下一步（未实施）

若治理 PR 本身仍频繁冲突，再评估 `glossary-entries/` 碎片 + `glossary:assemble`（仿 `tracker-entries/`）。当前以 **纪律 + `queue:check`** 为主。
