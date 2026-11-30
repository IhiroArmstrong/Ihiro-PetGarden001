# tracker fragment · feature/t93-sign-in-discoverability

| T93 D6 Sign in 可发现性 | UI可见 | 待人工测试 | **网页 + 官网桌面开闸包。** ⋯ / 抽屉最顶见 **Sign in**（已登录见脱敏邮箱，如 `s•••@gmail.com`）。**0–1 秒**开独立玻璃卡，无 Back to Preferences。步骤 1 只邮箱 + Continue，按钮下小字同意；Continue 立刻 Sending…。步骤 2 只读邮箱 + 验证码。成功进账号页（退出 / 删云端副本）。宽屏五图标扇面仍是练习组，没有 Sign in 图标。设置里不再有同一行。邀请关闸包：整行没有 Sign in（不是灰行 coming soon）。典藏卡按钮是 **Restore with email**，不是 Sign in。不测开闸隐私声明改写。 | — | — | feature/t93-sign-in-discoverability | `npm run dev` · `[data-testid=idle-account-email-restore]` · `#email-journey-restore-panel` | 2026-11-28 |

- 回归：点宽屏 ⋯ 后径向或列表须在 5s 内可见（glass-card / micro-ritual 冒烟）。
