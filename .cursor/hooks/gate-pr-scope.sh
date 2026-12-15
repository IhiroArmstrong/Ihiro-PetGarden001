#!/usr/bin/env bash
# beforeShellExecution — deny git commit that sneaks a new lane onto an OPEN PR.
# Lanes (SSOT for this gate):
#   agent     .cursor/**
#   ci        .github/**  .husky/**
#   glossary  GLOSSARY.md, SCHEDULING_GLOSSARY.md, queue-governance*
#   meta      WORKFLOW.md, AGENTS.md
#   docs-companion  task-entries / tracker-entries / issue-entries
#   docs      other focus-tiger/docs/**
#   scripts   focus-tiger/scripts/**
#   product   other focus-tiger/**
#   other     everything else
# A product PR may still take docs + task-entries. It may not gain agent, scripts,
# ci, glossary, meta, or other. No env bypass — Cursor owns stdin; the agent does not.
# User terminals do not run this hook. Merge/rebase commits are allowed.
set -euo pipefail

input="$(cat)"
HOOK_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if ! input="$(printf '%s' "$input" | python3 "$HOOK_DIR/unwrap_tracked_json.py")"; then
  python3 -c 'import json; print(json.dumps({"permission":"deny","user_message":"无法解开会话包装里的命令，已拦住。","agent_message":"gate-pr-scope: track-and-run payload did not decode"}, ensure_ascii=False))'
  exit 0
fi
export FT_PR_SCOPE_STDIN="$input"

python3 - <<'PY'
import json
import os
import re
import subprocess
import sys

def emit(obj):
    print(json.dumps(obj, ensure_ascii=False))
    raise SystemExit(0)

def allow():
    emit({"permission": "allow"})

def deny(user, agent):
    emit({
        "permission": "deny",
        "user_message": user,
        "agent_message": agent,
    })

try:
    payload = json.loads(os.environ.get("FT_PR_SCOPE_STDIN") or "{}")
except json.JSONDecodeError:
    allow()

command = payload.get("command") or ""
fixture = payload.get("ft_pr_scope_fixture")

GLOSSARY = {
    "focus-tiger/docs/GLOSSARY.md",
    "focus-tiger/docs/SCHEDULING_GLOSSARY.md",
    "focus-tiger/docs/queue-governance-readme.md",
}
COMPANIONS = (
    "focus-tiger/docs/task-entries/",
    "focus-tiger/docs/tracker-entries/",
    "focus-tiger/docs/issue-entries/",
)
EXTRA = {
    "product": {"docs", "docs-companion"},
    "docs": {"docs-companion"},
    "agent": {"scripts", "docs", "docs-companion", "meta"},
    "scripts": set(),
    "docs-companion": {"docs"},
    "ci": set(),
    "glossary": {"docs"},
    "meta": {"docs", "agent"},
    "other": set(),
}

def lane(path):
    p = path.strip().replace("\\", "/")
    if not p or p == ".":
        return ""
    if p in GLOSSARY or p.startswith("focus-tiger/docs/queue-governance"):
        return "glossary"
    if p.startswith(".cursor/") or p == ".cursor":
        return "agent"
    if p.startswith(".github/") or p.startswith(".husky/"):
        return "ci"
    if p in ("WORKFLOW.md", "AGENTS.md"):
        return "meta"
    if p.startswith(COMPANIONS):
        return "docs-companion"
    if p.startswith("focus-tiger/docs/"):
        return "docs"
    if p.startswith("focus-tiger/scripts/"):
        return "scripts"
    if p.startswith("focus-tiger/"):
        return "product"
    return "other"

def strip_heredocs(text):
    return re.sub(
        r"<<-?\s*['\"]?([A-Za-z0-9_]+)['\"]?\s*\n.*?\n\s*\1\b",
        " ",
        text,
        flags=re.S,
    )

def segments(text):
    return re.split(r"&&|\|\||;", strip_heredocs(text))

def is_commit(text):
    return any(re.search(r"(?:^|\s)git\s+commit\b", part) for part in segments(text))

def commit_dash_a(text):
    for part in segments(text):
        if not re.search(r"(?:^|\s)git\s+commit\b", part):
            continue
        if re.search(r"(?:^|\s)--all(?:\s|$)", part):
            return True
        # short cluster containing "a", e.g. -a, -am. Not --amend.
        if re.search(r"(?:^|\s)-[A-Za-z]*a[A-Za-z]*(?:\s|$)", part):
            return True
    return False

def git_add_plan(text):
    expand = False
    paths = []
    all_flags = {"-A", "--all", "-u", "--update", ".", "-a"}
    for part in segments(text):
        m = re.search(r"(?:^|\s)git\s+add\b(.*)$", part.strip())
        if not m:
            continue
        for tok in m.group(1).split():
            if tok in all_flags:
                expand = True
                continue
            if tok.startswith("-"):
                continue
            paths.append(tok)
    return expand, paths

def commit_pathspec(text):
    for part in segments(text):
        if not re.search(r"(?:^|\s)git\s+commit\b", part):
            continue
        if " -- " not in part:
            continue
        tail = part.split(" -- ", 1)[1]
        paths = [tok for tok in tail.split() if tok and not tok.startswith("-")]
        if paths:
            return paths
    return None

def lines(value):
    if value is None:
        return []
    if isinstance(value, list):
        return [str(x).strip() for x in value if str(x).strip()]
    return [ln.strip() for ln in str(value).splitlines() if ln.strip()]

def run(args, timeout=8):
    return subprocess.run(args, capture_output=True, text=True, timeout=timeout)

def porcelain_paths(text):
    out = []
    for line in text.splitlines():
        if len(line) < 4:
            continue
        path = line[3:].strip()
        if " -> " in path:
            path = path.split(" -> ", 1)[1].strip()
        if path:
            out.append(path)
    return out

def real_context():
    if not is_commit(command):
        allow()
    git_dir = run(["git", "rev-parse", "--git-dir"])
    if git_dir.returncode != 0:
        allow()
    gd = git_dir.stdout.strip()
    if any(os.path.exists(os.path.join(gd, name)) for name in (
        "MERGE_HEAD", "rebase-merge", "rebase-apply", "CHERRY_PICK_HEAD"
    )):
        allow()
    branch = run(["git", "branch", "--show-current"])
    if branch.returncode != 0:
        allow()
    name = branch.stdout.strip()
    if not name or name == "HEAD":
        allow()
    try:
        listed = run([
            "gh", "pr", "list", "--head", name, "--state", "open",
            "--json", "number,baseRefName", "--limit", "1",
        ])
    except (subprocess.TimeoutExpired, OSError):
        allow()
    if listed.returncode != 0:
        allow()
    try:
        prs = json.loads(listed.stdout or "[]")
    except json.JSONDecodeError:
        allow()
    if not prs:
        allow()
    base = prs[0].get("baseRefName") or "develop"
    diff = run(["git", "diff", "--name-only", f"origin/{base}...HEAD"], timeout=20)
    if diff.returncode != 0:
        diff = run(["git", "diff", "--name-only", f"{base}...HEAD"], timeout=20)
    if diff.returncode != 0:
        allow()
    staged = run(["git", "diff", "--cached", "--name-only"], timeout=20)
    unstaged = run(["git", "diff", "--name-only"], timeout=20)
    dirty = run(["git", "status", "--porcelain"], timeout=20)
    if staged.returncode != 0:
        allow()
    return {
        "hasPr": True,
        "prFiles": lines(diff.stdout),
        "staged": lines(staged.stdout),
        "unstaged": lines(unstaged.stdout if unstaged.returncode == 0 else ""),
        "dirty": porcelain_paths(dirty.stdout if dirty.returncode == 0 else ""),
    }

try:
    if fixture is not None:
        if fixture.get("merging"):
            allow()
        ctx = {
            "hasPr": bool(fixture.get("hasPr")),
            "prFiles": lines(fixture.get("prFiles")),
            "staged": lines(fixture.get("staged")),
            "unstaged": lines(fixture.get("unstaged")),
            "dirty": lines(fixture.get("dirty")),
        }
        if not is_commit(command):
            allow()
    else:
        ctx = real_context()

    if not ctx["hasPr"]:
        allow()

    spec = commit_pathspec(command)
    if spec is not None:
        files = spec
    else:
        files = set(ctx["staged"])
        if commit_dash_a(command):
            files.update(ctx["unstaged"])
        expand, added = git_add_plan(command)
        if expand:
            files.update(ctx["dirty"])
        files.update(added)
        files = sorted(files)

    if not files:
        allow()

    pr_lanes = {lane(p) for p in ctx["prFiles"] if lane(p)}
    allowed = set(pr_lanes)
    for item in pr_lanes:
        allowed |= EXTRA.get(item, set())

    bad = []
    for path in files:
        kind = lane(path)
        if not kind:
            continue
        if kind not in allowed:
            bad.append((path, kind))

    if not bad:
        allow()

    shown = ", ".join(f"{path} [{kind}]" for path, kind in bad[:12])
    more = ""
    if len(bad) > 12:
        more = f" …共 {len(bad)} 个"
    deny(
        "这次提交被拦住了：当前这条合并请求里还没有这类文件，不能顺手夹进去。请另开一条改动；你自己在终端里提交则不受这个拦。",
        "gate-pr-scope: OPEN PR 上禁止夹带另一车道。"
        f" 违规：{shown}{more}。"
        "不要改措辞重试，不要设环境变量绕过。从 develop 另开分支。"
        "只有用户自己在终端执行的 git commit 不经过此钩子。",
    )
except SystemExit:
    raise
except Exception:
    allow()
PY
