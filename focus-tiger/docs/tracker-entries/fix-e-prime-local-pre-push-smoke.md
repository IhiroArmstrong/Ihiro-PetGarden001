# fix/e-prime-local-heavy-media-stub

| E′ 本机 pre-push 冒烟对齐 CI | 纯后端 | 仅单元测试覆盖 | **不是产品功能。** `openFreshProductShell` 始终 stub 大音频；`FT_OPEN_SHELL_RELIABLE=1`（pre-push 自动设）启用 :5199 探活、双次 goto、smoke retry 1。修顺序触发的 `goto_timeout`（row 15 / Sign in），非菜单产品红。 | — | — | `e2e/helpers/product-shell.js` · `pre-push-startup-smoke.js` | 2026-12-05 |