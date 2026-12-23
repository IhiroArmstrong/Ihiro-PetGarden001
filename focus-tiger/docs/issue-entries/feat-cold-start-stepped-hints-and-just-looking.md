# feat: 新用户取向引导 · 产品第二刀（逐步轻提示 + 坐中/跨天轻提示 +「只是看看」首页阿寅一句话）

- **Branch**: `feat/cold-start-stepped-hints-and-just-looking`
- **Base**: `ac8afe6c8219da739fc85ee576f0b9857875db26` (`origin/develop` at dispatch)
- **Date**: 2026-12-24 (Asia/Shanghai)
- **Scope**: Product Knife 2 of New User Orientation Guidance (Plan A).
- **Status**: 已实现，待模拟测试 / 人工验收（未标已验）。

## Summary

1. **Landing-surface stepped hints** (`coldStartSteppedHintsState.js`, `coldStartSteppedHintsDecision.js`, `ColdStartSteppedHintStrip.js`):
   - Per orientation direction (D1 study-work, D2 breath, D3 mindfulness, D4 confide desktop-only), a 3-step sequence: finish one step, then gently hint the next.
   - Each strip shows "Step n of total", can be closed anytime (closed for this page; next step still appears after progress), and has "Don't show again" persisted.
   - Step progress advances from real clicks (D1: companion picker → duration picker → sit starts) and sit start/end transitions; out-of-order or repeated signals never skip ahead.
2. **In-session / cross-day contextual hints** (only when the real scenario happens, once each):
   - D1: mid-sit Rise hint; return after ≥20 s away → "gently tap Yin" hint; after ≥1 completed sit, home hint "continue like last time & Space start/pause".
   - D2: My Practices panel open → share/import hint; reminder / desk-start preferences expanded or after a session → reminder hint.
   - D3: awaken invite / micro check-in visible → gentle hint.
   - D4 (desktop only, `isDesktopShellRuntime`): `#tiger-reflection-moment` visible → Reflection Companion hint. Detected via DOM only; `TigerReflectionMoment.js` untouched.
3. **"Just looking around" home one-liner**: when this tab's orientation choice is `browse` and home is idle, Yin's one-liner points to the central start button. Marked seen when shown or dismissed, persisted; pressing the start button also marks it seen.
4. **Rendering**: strips are inserted in normal document flow right after `#session-start-dock` (below the start button) or inside/after the relevant panel. No fixed/absolute positioning, no z-index, no mask, spotlight or arrows; no `Z_INDEX.md` change.
5. **Wiring**: `index.html` loads `coldStartSteppedHintsBootstrap.js` as its own module script; `main.js` untouched (B1 line cap). Hints hide while the orientation card is open.
6. **Copy**: all new EN/ZH/JA strings in new slice `cold-start-stepped-hints.json`, read directly by `coldStartSteppedHintsCopy.js`; `localeSliceModules.js` untouched; zero UJ IDs.

## Storage

- `focus-tiger.cold-start-stepped-hints.v1` (localStorage): muted ids, seen contextual ids, landing progress, justLookingSeen. Null/throwing storage falls back to in-memory state.

## Tests

- `src/ui/coldStartSteppedHints.test.js`: trilingual parity, zero UJ IDs, JA script guards, stepped progression, persistence, null-storage safety, all D1–D4 triggers incl. D4 desktop gating, Just-looking single-show, inline/no-mask guards, bootstrap wiring.
