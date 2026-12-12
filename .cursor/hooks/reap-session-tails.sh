#!/usr/bin/env bash
# stop + sessionEnd — stop leftover commands that belong to THIS conversation.
# Generic: any command the gate wrapped. Does not start another model turn.
# Always prints `{}` and exits 0.
set -u

HOOK_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INPUT="$(cat)"

FT_HOOK_DIR="$HOOK_DIR" /usr/bin/python3 -c '
import json, os, re, signal, subprocess, sys, time

hook_dir = os.environ["FT_HOOK_DIR"]
raw = sys.stdin.read()
root = os.path.join(hook_dir, "state", "session-tails")
QA_MARK = "Zen-tiger-Pet-garden001-wt-develop-qa"

def finish():
    raise SystemExit(0)

try:
    data = json.loads(raw) if raw.strip() else {}
except json.JSONDecodeError:
    finish()

if not isinstance(data, dict):
    finish()

cid = ""
for key in ("conversation_id", "conversationId", "session_id", "sessionId", "composer_id", "composerId"):
    val = data.get(key)
    if isinstance(val, str) and val.strip():
        cid = val.strip()
        break
if not cid:
    blob = " ".join(
        str(data.get(k) or "")
        for k in ("transcript_path", "cwd", "session_id")
    )
    m = re.search(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}", blob)
    if m:
        cid = m.group(0)
if not cid:
    # Do not reap the shared "unknown" bucket: that would cross chats.
    finish()

safe = "".join(ch if ch.isalnum() or ch in "_.-" else "_" for ch in cid)
bucket = os.path.join(root, safe)
if not os.path.isdir(bucket):
    finish()

def run(args):
    try:
        return subprocess.run(args, capture_output=True, text=True, timeout=3)
    except (OSError, subprocess.TimeoutExpired):
        return None

def cmdline(pid):
    r = run(["ps", "-p", str(pid), "-o", "command="])
    return (r.stdout or "").strip() if r else ""

def lstart(pid):
    r = run(["ps", "-p", str(pid), "-o", "lstart="])
    return (r.stdout or "").strip() if r else ""

def cwd_of(pid):
    r = run(["lsof", "-a", "-p", str(pid), "-d", "cwd", "-Fn"])
    if not r:
        return ""
    for line in (r.stdout or "").splitlines():
        if line.startswith("n"):
            return line[1:]
    return ""

def children(pid):
    r = run(["pgrep", "-P", str(pid)])
    if not r or not r.stdout.strip():
        return []
    out = []
    for part in r.stdout.split():
        if part.isdigit():
            out.append(int(part))
    return out

def tree(pid, seen=None):
    if seen is None:
        seen = set()
    if pid in seen:
        return []
    seen.add(pid)
    found = [pid]
    for kid in children(pid):
        found.extend(tree(kid, seen))
    return found

def keep_for_qa(pid):
    for p in tree(pid):
        blob = cmdline(p) + "\n" + cwd_of(p)
        if QA_MARK in blob and ("5173" in blob or "desktop:dev" in blob or "dev:qa" in blob):
            return True
    return False

def still_alive(pid):
    r = run(["ps", "-p", str(pid), "-o", "pid="])
    return bool(r and r.stdout.strip())

for name in os.listdir(bucket):
    if not name.endswith(".pid"):
        continue
    path = os.path.join(bucket, name)
    try:
        lines = open(path, encoding="utf-8").read().splitlines()
    except OSError:
        continue
    if not lines or not lines[0].strip().isdigit():
        try:
            os.remove(path)
        except OSError:
            pass
        continue
    pid = int(lines[0].strip())
    want = lines[1].strip() if len(lines) > 1 else ""
    got = lstart(pid)
    if not got or (want and got != want):
        try:
            os.remove(path)
        except OSError:
            pass
        continue
    if keep_for_qa(pid):
        continue
    # Walk parents, not process groups: timeout(1) moves the command into its own group.
    victims = tree(pid)
    for p in reversed(victims):
        try:
            os.kill(p, signal.SIGTERM)
        except OSError:
            pass
    try:
        if os.getpgid(pid) == pid:
            os.killpg(pid, signal.SIGTERM)
    except OSError:
        pass
    time.sleep(0.3)
    if still_alive(pid) or any(still_alive(p) for p in victims):
        for p in reversed(tree(pid)):
            try:
                os.kill(p, signal.SIGKILL)
            except OSError:
                pass
        try:
            if os.getpgid(pid) == pid:
                os.killpg(pid, signal.SIGKILL)
        except OSError:
            pass
    if not still_alive(pid):
        try:
            os.remove(path)
        except OSError:
            pass

finish()
' <<<"$INPUT"

echo '{}'
exit 0
