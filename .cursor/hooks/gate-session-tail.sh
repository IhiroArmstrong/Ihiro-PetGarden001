#!/usr/bin/env bash
# preToolUse — generic session-tail gate. Not tied to any one command name.
# - Refuse "notify me when output matches": that starts another model turn
#   after the reply is already finished.
# - Wrap Shell commands so the turn-end reaper can stop whatever is still
#   running, and so a forgotten command cannot sit for hours.
# fail-open: on parser trouble, allow the original call.
set -u

HOOK_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INPUT="$(cat)"

FT_HOOK_DIR="$HOOK_DIR" /usr/bin/python3 - "$INPUT" <<'PY'
import base64, json, os, re, sys

hook_dir = os.environ["FT_HOOK_DIR"]
raw = sys.argv[1] if len(sys.argv) > 1 else ""

def allow():
    print(json.dumps({"permission": "allow"}))
    raise SystemExit(0)

def deny(user, agent):
    print(json.dumps({
        "permission": "deny",
        "user_message": user,
        "agent_message": agent,
    }))
    raise SystemExit(0)

try:
    data = json.loads(raw) if raw.strip() else {}
except json.JSONDecodeError:
    allow()

def has_notify(obj):
    if isinstance(obj, dict):
        note = obj.get("notify_on_output")
        if isinstance(note, dict) and note.get("pattern"):
            return True
        if isinstance(note, str) and note.strip():
            return True
        return any(has_notify(v) for v in obj.values())
    if isinstance(obj, list):
        return any(has_notify(v) for v in obj)
    return False

if has_notify(data):
    deny(
        "这条命令订阅了输出通知。回合结束后每匹配一次都会再叫一轮模型。请去掉通知，需要结果就在本回合里等它结束。",
        "gate-session-tail: notify_on_output wakes a model turn after the reply. Remove it and wait in this turn if you need the result.",
    )

name = str(data.get("tool_name") or data.get("tool") or "")
if not re.search(r"shell", name, re.I):
    allow()

ti = data.get("tool_input")
if not isinstance(ti, dict):
    ti = data.get("arguments")
if not isinstance(ti, dict):
    ti = {}

cmd = ti.get("command") or data.get("command") or ""
if not isinstance(cmd, str) or not cmd.strip():
    allow()
if "track-and-run-launcher.py" in cmd or "track-and-run.sh" in cmd:
    allow()

cid = data.get("conversation_id") or data.get("conversationId") or data.get("session_id") or ""
cid = re.sub(r"[^A-Za-z0-9_.-]", "_", str(cid)) or "unknown"
root = os.path.join(hook_dir, "state", "session-tails")
launcher = os.path.join(hook_dir, "track-and-run-launcher.py")
b64 = base64.b64encode(cmd.encode()).decode()
wrapped = "FT_AGENT_CONV_ID=%s FT_AGENT_TRACK_ROOT=%s python3 %s %s" % (
    json.dumps(cid),
    json.dumps(root),
    json.dumps(launcher),
    json.dumps(b64),
)

new_input = dict(ti)
new_input["command"] = wrapped
new_input.pop("notify_on_output", None)
try:
    bu = int(new_input.get("block_until_ms"))
except (TypeError, ValueError):
    bu = None
# 0 means "background immediately" and is kept: the reaper stops it when the turn ends.
if bu is not None and bu > 1200000:
    new_input["block_until_ms"] = 1200000

print(json.dumps({"permission": "allow", "updated_input": new_input}, ensure_ascii=False))
PY
