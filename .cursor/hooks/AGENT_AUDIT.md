# Agent hook audit log (local JSONL)

**Cost:** zero LLM tokens — append-only shell + `jq`.

**File:** `.cursor/hooks/state/agent-audit.jsonl` (gitignored with `state/`).

**Events recorded**

| Event | When |
| --- | --- |
| `beforeShellExecution` / `afterShellExecution` | e2e, Playwright, `npm run test`, destructive `git`, `gh pr` / workflow |
| `subagentStart` | Any subagent spawn attempt (before deny) |
| `preCompact` | Context compaction |
| `toolExploreBudget` | Explore soft/hard budget ask or deny |

**Quick view (last 20 lines)**

```bash
tail -n 20 .cursor/hooks/state/agent-audit.jsonl | jq -c .
```

**Per conversation**

```bash
jq 'select(.conversation_id=="YOUR_ID")' .cursor/hooks/state/agent-audit.jsonl
```

Commands are truncated to 500 characters; shell output is length-only (not full text).