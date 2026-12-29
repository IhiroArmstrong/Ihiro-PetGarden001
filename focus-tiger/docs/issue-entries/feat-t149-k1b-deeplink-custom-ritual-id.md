---
ledger: T149-K1b Apple Shortcuts & 工作流集成（samatia://practice?start=ritual&id= 精确匹配本机自定义仪式）
kind: progress
status: 跟进中
updated: 2026-12-29
---

# T149-K1b · Deep links to local custom rituals

- **Branch**: `feat/t149-k1b-deeplink-custom-ritual-id`
- **Base**: `origin/develop` (`dbaa3861d0b80110fb3033fae556b3297ebf1288`)
- **Date**: 2026-12-29

## Summary

`samatia://practice?start=ritual&id=<id>` previously started only the built-in `morning-arrival` and `evening-unwind` presets.

- Built-in presets keep their existing parsing and launch behavior and take precedence.
- Other ritual IDs must be 1–128 ASCII characters, start with a letter or digit, and contain only letters, digits, `_` or `-`. This covers generated `crt_…` IDs and saved starter rituals. Encoded custom IDs, duplicate ID parameters, unsafe characters, and prototype keys are rejected.
- The renderer looks up the exact, case-sensitive ID in the local custom ritual library through the read-only `getCustomRitualById`. It starts the saved ritual through the same playback entry and access gate as the library's Start button.
- A missing or deleted ritual, or a ritual that cannot start, shows a gentle localized notice from an independent EN/JA/ZH locale slice. The notice does not echo the incoming ID or expose underlying errors.
- Cold-start deferral and busy-session behavior remain unchanged. No storage keys, desktop files, or custom ritual storage modules were changed.

## Verification

- `focus-tiger/src/ui/practiceDeepLinkCustomRitual.test.js` covers built-in presets, exact local matches, missing and deleted rituals, injection attempts, access control, and deferred/busy sessions.
- Status remains pending review and user acceptance.
