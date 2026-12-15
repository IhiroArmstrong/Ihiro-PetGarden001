#!/usr/bin/env bash
# beforeShellExecution — refuse branch switches in the primary checkout.
# Two feature branches must not take turns on the primary worktree.
# Linked worktrees (git worktree add) are allowed to checkout their own branch.
# develop ↔ main in the primary checkout is allowed.
# No env bypass. User terminals do not run this hook.
# The husky "primary + develop" pre-commit gate stays; it does not cover this.
set -euo pipefail

input="$(cat)"
HOOK_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if ! input="$(printf '%s' "$input" | python3 "$HOOK_DIR/unwrap_tracked_json.py")"; then
  python3 -c 'import json; print(json.dumps({"permission":"deny","user_message":"无法解开会话包装里的命令，已拦住。","agent_message":"gate-main-feature-switch: track-and-run payload did not decode"}, ensure_ascii=False))'
  exit 0
fi
export FT_MAIN_SWITCH_STDIN="$input"

python3 - <<'PY'
import json
import os
import shlex
import subprocess

def emit(obj):
    print(json.dumps(obj, ensure_ascii=False))
    raise SystemExit(0)

def allow():
    emit({"permission": "allow"})

def deny(current, target):
    emit({
        "permission": "deny",
        "user_message": "主仓不能换到另一条功能旁支。这次切换已拦住。请用并列目录的 worktree，不要在主仓 checkout。",
        "agent_message": (
            "gate-main-feature-switch: 主仓当前在「%s」，拒绝切到「%s」。"
            "不要在主仓执行 git checkout / git switch"
            "（含先切 develop 或 main 再切旁支，含 checkout -b / switch -c，含 bash -lc 包一层）。"
            "在主仓只运行 git worktree add -b <分支> <并列目录> <基线>，"
            "然后只在那个目录里改、提交、推送。"
            "同一条分支再 checkout、以及 git checkout -- <文件> 可以。"
            "develop 与 main 之间的切换可以。"
            "没有环境变量可以跳过。用户自己的终端不经过这个钩子。"
            "提交前的「主仓 + develop」闸仍然有效，它盖不住这次。"
        ) % (current, target),
    })

try:
    payload = json.loads(os.environ.get("FT_MAIN_SWITCH_STDIN") or "{}")
except json.JSONDecodeError:
    allow()

command = payload.get("command") or ""
fixture = payload.get("ft_main_switch_fixture")

TRUNKS = {"develop", "main", "master"}
CREATE_FLAGS = {"-b", "-B", "-c", "-C", "--orphan", "--create", "--force-create"}
VALUE_FLAGS = {"--conflict", "--pathspec-from-file", "--recurse-submodules", "--no-recurse-submodules"}
WRAPPERS = {"command", "nice", "time", "nohup", "exec", "env"}
SHELLS = {"bash", "sh", "zsh", "dash"}

def norm(path):
    return os.path.normpath(path) if path else path

def resolve(base, path):
    if not path:
        return norm(base)
    if os.path.isabs(path):
        return norm(path)
    return norm(os.path.join(base or "", path))

def short_name(name):
    n = name.strip()
    for prefix in ("refs/heads/", "refs/remotes/origin/"):
        if n.startswith(prefix):
            n = n[len(prefix):]
    if n.startswith("origin/"):
        n = n[len("origin/"):]
    return n

def is_topic(name):
    if not name or name in ("HEAD", "-", "__detach__", "__new__"):
        return False
    return short_name(name) not in TRUNKS

def same_branch(current, target):
    if target == "HEAD":
        return True
    if not current or not target:
        return False
    if current == target:
        return True
    return short_name(current) == short_name(target) and not target.startswith("origin/") and not target.startswith("refs/remotes/")

def looks_like_path(name):
    if name in ("-", "__detach__", "__new__", "HEAD"):
        return False
    if name.startswith(("./", "../", "/")):
        return True
    base = name.rsplit("/", 1)[-1]
    return "." in base

def should_deny(primary, current, target):
    if not primary or target is None:
        return False
    if target in ("__detach__", "-"):
        return True
    if same_branch(current or "", target):
        return False
    if is_topic(current) or is_topic(target) or target == "__new__":
        return True
    return False

def branch_switch_target(subcommand, args):
    if subcommand == "checkout" and "--" in args:
        return None
    i = 0
    while i < len(args):
        a = args[i]
        if a in CREATE_FLAGS:
            if i + 1 >= len(args):
                return "__new__"
            return args[i + 1]
        if a.startswith("--orphan=") or a.startswith("--create="):
            return a.split("=", 1)[1] or "__new__"
        if a == "--detach":
            return "__detach__"
        if a in VALUE_FLAGS:
            i += 2
            continue
        if a == "--":
            return None
        if a == "-":
            return "-"
        if a.startswith("-"):
            i += 1
            continue
        if looks_like_path(a):
            return None
        return a
    return None

def split_segments(text):
    parts = []
    buf = []
    quote = None
    i = 0
    while i < len(text):
        c = text[i]
        if quote:
            buf.append(c)
            if c == quote and (i == 0 or text[i - 1] != "\\"):
                quote = None
            i += 1
            continue
        if c in ("'", '"'):
            quote = c
            buf.append(c)
            i += 1
            continue
        if text.startswith("&&", i) or text.startswith("||", i):
            parts.append("".join(buf))
            buf = []
            i += 2
            continue
        if c in ";\n|":
            parts.append("".join(buf))
            buf = []
            i += 1
            continue
        buf.append(c)
        i += 1
    parts.append("".join(buf))
    return [p.strip() for p in parts if p.strip()]

def unwrap_git(tokens):
    i = 0
    while i < len(tokens):
        tok = tokens[i]
        if "=" in tok and not tok.startswith("-") and not tok.startswith("/"):
            i += 1
            continue
        base = os.path.basename(tok)
        if base in WRAPPERS:
            i += 1
            if base == "env":
                while i < len(tokens) and "=" in tokens[i] and not tokens[i].startswith("-"):
                    i += 1
            if base == "nice" and i < len(tokens) and tokens[i] == "-n":
                i += 2
            continue
        if base == "git" or tok.endswith("/git"):
            return tokens[i:]
        return None
    return None

def split_git_invocation(tokens):
    i = 1
    work = None
    while i < len(tokens):
        t = tokens[i]
        if t == "-C" and i + 1 < len(tokens):
            work = tokens[i + 1]
            i += 2
            continue
        if t.startswith("-C") and len(t) > 2:
            work = t[2:]
            i += 1
            continue
        if t in ("-c", "--git-dir", "--work-tree", "--namespace", "--super-prefix", "--config-env"):
            i += 2
            continue
        if t.startswith("--git-dir=") or t.startswith("--work-tree=") or (t.startswith("-c") and t != "-c"):
            i += 1
            continue
        if t.startswith("-"):
            i += 1
            continue
        break
    return work, tokens[i:]

def nested_scripts(tokens):
    if not tokens:
        return []
    base = os.path.basename(tokens[0])
    out = []
    if base in SHELLS:
        i = 1
        while i < len(tokens):
            t = tokens[i]
            if t in ("-c", "-lc", "-cl") and i + 1 < len(tokens):
                out.append(tokens[i + 1])
                i += 2
                continue
            i += 1
    if base == "eval" and len(tokens) > 1:
        out.append(" ".join(tokens[1:]))
    return out

def probe(path):
    def git(*args):
        proc = subprocess.run(
            ["git", "-C", path, *args],
            capture_output=True,
            text=True,
        )
        if proc.returncode != 0:
            return None
        return proc.stdout.strip()

    common = git("rev-parse", "--path-format=absolute", "--git-common-dir")
    here = git("rev-parse", "--absolute-git-dir")
    branch = git("rev-parse", "--abbrev-ref", "HEAD")
    if not common or not here or not branch:
        return None
    primary = os.path.realpath(common) == os.path.realpath(here)
    return {"primary": primary, "branch": branch}

roots = {}
if isinstance(fixture, dict):
    for key, info in (fixture.get("roots") or {}).items():
        roots[norm(key)] = info

def lookup(path):
    key = norm(path)
    if isinstance(fixture, dict):
        return roots.get(key)
    return probe(key)

if isinstance(fixture, dict):
    cwd = payload.get("cwd") or fixture.get("cwd") or ""
else:
    cwd = payload.get("cwd") or os.getcwd()

hit = None

def walk(text, here, depth):
    global hit
    if hit or depth > 4:
        return
    for seg in split_segments(text):
        if hit:
            return
        try:
            tokens = shlex.split(seg, posix=True)
        except ValueError:
            if "git" in seg and ("checkout" in seg or "switch" in seg):
                hit = ("?", "unparsed", here)
            return
        if not tokens:
            continue
        if os.path.basename(tokens[0]) == "cd" and len(tokens) >= 2 and tokens[1] != "-":
            here = resolve(here, tokens[1])
            continue
        for script in nested_scripts(tokens):
            walk(script, here, depth + 1)
            if hit:
                return
        git_tokens = unwrap_git(tokens)
        if not git_tokens:
            continue
        work, rest = split_git_invocation(git_tokens)
        if not rest or rest[0] not in ("checkout", "switch"):
            continue
        target = branch_switch_target(rest[0], rest[1:])
        if target is None:
            continue
        root = resolve(here, work) if work else here
        info = lookup(root)
        if info is None:
            hit = ("?", target, root)
            return
        current = info.get("branch") or ""
        if should_deny(bool(info.get("primary")), current, target):
            hit = (current or "?", target, root)
            return

walk(command, cwd, 0)
if hit:
    deny(hit[0], hit[1])
allow()
PY
