# feat/custom-rituals-p1e-backup-starters

| 自定义练习 P1e 备份白名单与三条精简起步模板 | UI可见 | 待人工测试 | **主路径**：`/?product=1` → 我的练习 → 见三条起步模板（起步模板 vs 我的练习）→ 复制为我的练习 → 编辑保存；可直接开始练。刷新后仍是 3 条起步，不重复。**备份**：导出含 `focus-tiger.custom-rituals.v1` JSON 与官方 soundId，无 user-* 音频字节；reset 含该键；缺 user-* 静音不崩。旧三条 RitualFlow 入口不变。**测**：`node --test src/core/customRitual/customRitualBackup.test.js src/core/customRitual/customRitualStarters.test.js` | — | — | — | `/?product=1` | 2026-12-17 |
