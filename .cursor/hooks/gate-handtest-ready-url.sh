#!/usr/bin/env bash
# stop — when the agent invites browser handtest without a full local URL, auto-followup once.
# SSOT: .cursor/rules/focus-tiger-handtest-ready-urls.mdc (handtest-ready-urls)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib_common.sh"

INPUT=$(read_stdin_json)
STATUS=$(field "$INPUT" '.status' '')
LOOP=$(field "$INPUT" '.loop_count' '0')
TRANSCRIPT=$(field "$INPUT" '.transcript_path' '')

if [ "$STATUS" != "completed" ]; then
  echo '{}'
  exit 0
fi

# hooks.json sets loop_limit: 1 — belt-and-suspenders
if [ "${LOOP:-0}" -ge 1 ] 2>/dev/null; then
  echo '{}'
  exit 0
fi

if [ -z "$TRANSCRIPT" ] || [ ! -f "$TRANSCRIPT" ]; then
  echo '{}'
  exit 0
fi

VIOLATION=$(
  TRANSCRIPT_PATH="$TRANSCRIPT" python3 <<'PY'
import json
import os
import re
import sys

path = os.environ["TRANSCRIPT_PATH"]
invite = re.compile(
    r"请你操作|请你复测|测试链接（可直接点开）|测试链接|Safari|浏览器复测|浏览器.*点|硬刷新|肉眼复测|请你.*点",
    re.I,
)
url = re.compile(r"http://127\.0\.0\.1:\d+")

last_text = ""
with open(path, encoding="utf-8") as f:
    for line in f:
        line = line.strip()
        if not line:
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError:
            continue
        if row.get("role") != "assistant":
            continue
        chunks = []
        msg = row.get("message") or {}
        for part in msg.get("content") or []:
            if isinstance(part, dict) and part.get("type") == "text":
                chunks.append(part.get("text") or "")
        text = "".join(chunks)
        if text.strip():
            last_text = text

if not last_text or not invite.search(last_text):
    sys.exit(0)
if url.search(last_text):
    sys.exit(0)
print("1")
PY
)

if [ -n "$VIOLATION" ]; then
  jq -n \
    --arg m 'handtest-ready-url 硬闸：上条回复请了用户做浏览器复测，但没有可点满的 http://127.0.0.1:端口/…?… 测试链接。本回合先在本机起好 Vite（或 desktop:dev），curl 2xx 后，在同条回复最前给「测试链接（可直接点开）」小节，再写请你操作。禁止让用户自己 npm run dev 作为第一步。' \
    '{followup_message:$m}'
  exit 0
fi

echo '{}'
exit 0