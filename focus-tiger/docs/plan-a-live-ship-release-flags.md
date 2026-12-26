# Plan A · Live ship release flags (PO checklist)

Before cutting a customer-facing `--dir` / DMG build, confirm **all three** stay off **and** the update feed points at the locked host.  
Mechanical checks: `npm run build:verify-no-qa-boot`, `npm run build:verify-cloud-gate -- --require-dist`, and `npm run build:verify-update-feed` after `npm run build`; `desktop/scripts/pack.js` exits if QA env is set, the cloud gate default is off, or the update URL is not `https://updates.twinsology.com/`.

| Flag | What must be true | Where enforced |
|---|---|---|
| **QA boot** | No `FT_QA_BOOT` / `VITE_FT_QA_BOOT` at pack time; dist has no `qaSeed*` / inlined `VITE_FT_QA_BOOT=1` | `desktop/scripts/pack.js` · `scripts/verify-no-qa-boot-in-dist.js` |
| **Practice Study menu + T83 invite** | On `origin/develop`, the voluntary Practice Study entry is **not** hidden by a release gate. Preferences lists Practice Study, and the first-sit invite can appear after a qualified practice. Upload stays **off by default**: weekly POST runs only after explicit consent (`hasCoPracticeResearchConsent`). The hide-gate file `src/core/practiceStudyReleaseGate.js` was added only on unmerged `origin/feat/plan-a-release-qa-guard` (`ee31dfccc`) and is **not** on develop. Real controls: `src/core/coPracticeResearchConsent.js` (default `granted: false`), `src/core/coPracticeResearchUpload.js`, `src/core/coPracticeResearchWeeklySchedule.js`, `src/core/coPracticeResearchFirstSitPrompt.js`, `src/core/preferencesCenterCatalog.js`. | `src/core/coPracticeResearchConsent.js` · `src/core/preferencesCenterCatalog.js` · `src/core/coPracticeResearchFirstSitPrompt.js` · `src/main.js` |
| **Cloud practice backup (12/8 invite DMG)** | Packed dist inlines **OFF** (`VITE_FT_PRACTICE_BACKUP_CLOUD=0`, pack.js default). Source fallback stays **true**. Setapp / MAS still hide the Preferences email row. Public open-gate pack later: `VITE_FT_PRACTICE_BACKUP_CLOUD=1`. | `src/core/practiceBackup/practiceBackupCloudEnabled.js` · `isEmailJourneyCloudUiAllowedForChannel` · `scripts/verify-first-pack-cloud-gate.js` |
| **Desktop update feed** | Canonical URL `https://updates.twinsology.com/` (https, that host only). Packaged builds use it even if `FT_UPDATE_FEED_URL` is unset. If the env is set, it must match the same host. | `src/core/desktopUpdateFeedUrl.js` · `scripts/verify-first-pack-update-feed.js` · `desktop/updater/updaterRuntime.js` |

The env names `FT_PRACTICE_STUDY_MENU` / `VITE_FT_PRACTICE_STUDY_MENU` are **not read** by develop source. Do not treat them as a production hide switch. Voluntary research upload remains consent-gated and default off.

12/8 invite DMG: email cloud save **off** (PO 2026-11-24 · A). Source still contains D1–D4. Store channels stay off. Open-gate requires C+D, B5 capture, and Privacy copy sign-off.
