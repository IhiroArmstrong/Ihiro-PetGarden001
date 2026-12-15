#!/usr/bin/env bash
# Hard gate for destructive / highest-risk git & gh commands.
# Split compound shells (&& || ; | newline); any high-risk segment => ask.
# Normal git push, gh pr create, and read-only git merge-base may pass.
# Force / delete / mirror push, merge, reset, clean, rebase, gh pr merge, repo delete => ask.
# Wired from beforeShellExecution (Allowlist + Auto-review).
set -euo pipefail

input="$(cat)"
cmd="$(python3 -c 'import json,sys; print(json.load(sys.stdin).get("command",""))' <<<"$input")"

python3 - "$cmd" <<'PY'
import json, re, shlex, sys

cmd = sys.argv[1]


def allow(agent=None):
    out = {"permission": "allow"}
    if agent:
        out["agent_message"] = agent
    print(json.dumps(out))
    raise SystemExit(0)


def ask(user, agent):
    print(
        json.dumps(
            {
                "permission": "ask",
                "user_message": user,
                "agent_message": agent,
            }
        )
    )
    raise SystemExit(0)


def split_segments(raw):
    parts = re.split(r"\s*(?:&&|\|\||;|\n)+\s*", raw)
    out = []
    for part in parts:
        for piece in re.split(r"(?<!\|)\|(?!\|)", part):
            piece = piece.strip()
            if piece:
                out.append(piece)
    return out


def tokenize(segment):
    try:
        return shlex.split(segment, posix=True)
    except ValueError:
        return segment.split()


def skip_env_assignments(tokens):
    i = 0
    while i < len(tokens) and re.match(r"^[A-Za-z_][A-Za-z0-9_]*=", tokens[i]):
        i += 1
    return tokens[i:]


def git_verb_and_args(tokens):
    """Return (verb, args) for `git [global opts] <verb> ...`, else (None, [])."""
    tokens = skip_env_assignments(tokens)
    if not tokens or tokens[0] != "git":
        return None, []
    i = 1
    while i < len(tokens):
        t = tokens[i]
        if t in ("-C", "-c"):
            i += 2
            continue
        if t.startswith("-"):
            i += 1
            continue
        break
    if i >= len(tokens):
        return None, []
    return tokens[i], tokens[i + 1 :]


def gh_tokens(tokens):
    tokens = skip_env_assignments(tokens)
    if not tokens or tokens[0] != "gh":
        return []
    return tokens[1:]


FORCE_LONG = (
    "--force",
    "--force-with-lease",
    "--force-if-includes",
    "--delete",
    "--mirror",
    "--prune",
)


def is_risky_git_push(args):
    i = 0
    positionals = []
    while i < len(args):
        a = args[i]
        if a == "--":
            positionals.extend(args[i + 1 :])
            break
        if a in FORCE_LONG or a.startswith("--force-with-lease=") or a.startswith(
            "--force-if-includes="
        ):
            return True
        if a.startswith("--"):
            i += 1
            continue
        if a.startswith("-") and not a.startswith("--"):
            letters = a[1:]
            if "f" in letters or "d" in letters:
                return True
            i += 1
            continue
        positionals.append(a)
        i += 1
    for p in positionals:
        if p.startswith("+") or p.startswith(":"):
            return True
        if ":" in p and p.split(":", 1)[0].startswith("+"):
            return True
    return False


def segment_risk(segment):
    tokens = tokenize(segment)
    verb, args = git_verb_and_args(tokens)
    if verb == "reset":
        return "git reset can discard local commits or staging. Confirm before running."
    if verb == "clean":
        return "git clean can delete untracked files. Confirm before running."
    if verb == "rebase":
        return "git rebase rewrites history. Confirm before running."
    if verb == "merge-base":
        return None
    if verb == "merge":
        return "git merge can combine branches and create conflicts. Confirm before running."
    if verb == "push":
        if is_risky_git_push(args):
            return "This git push can force, delete, or overwrite remote refs. Confirm before running."
        return None

    gh = gh_tokens(tokens)
    if len(gh) >= 2 and gh[0] == "pr" and gh[1] == "merge":
        return "gh pr merge merges a pull request on GitHub. Confirm before running."
    if len(gh) >= 2 and gh[0] == "repo" and gh[1] == "delete":
        return "gh repo delete removes a remote repository. Confirm before running."
    if len(gh) >= 2 and gh[0] == "pr" and gh[1] == "create":
        return None
    return None


reasons = []
for seg in split_segments(cmd):
    reason = segment_risk(seg)
    if reason:
        reasons.append(reason)

if reasons:
    ask(
        reasons[0],
        "gate-destructive-shell: approval required for: " + cmd[:240],
    )

allow("gate-destructive-shell: no high-risk segment")
PY
