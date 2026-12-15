#!/usr/bin/env bash
# Local JSONL audit for heavy / gated agent actions (zero LLM cost).
set -uo pipefail

HOOK_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib_common.sh
source "$HOOK_ROOT/lib_common.sh"

EVENT="${AUDIT_EVENT:-unknown}"
INPUT=$(read_stdin_json)

if command -v python3 >/dev/null 2>&1; then
  blob=$(AUDIT_STDIN_JSON="$INPUT" python3 - <<'PY'
import json, os
raw = os.environ.get("AUDIT_STDIN_JSON", "{}")
try:
    data = json.loads(raw)
except json.JSONDecodeError:
    data = {}
row = {"conversation_id": str(data.get("conversation_id") or "unknown")}
cmd = data.get("command")
if cmd:
    row["command"] = str(cmd)[:500]
for key in ("tool_name", "subagent_type", "exit_code"):
    if data.get(key) not in (None, ""):
        row[key] = data.get(key)
if data.get("output") is not None:
    row["output_bytes"] = len(str(data.get("output")))
print(json.dumps(row, ensure_ascii=False))
PY
  )
else
  blob='{"conversation_id":"unknown"}'
fi

audit_append_jsonl "$EVENT" "$blob"

case "$EVENT" in
  beforeShellExecution)
    emit_allow
    ;;
  *)
    echo '{}'
    exit 0
    ;;
esac