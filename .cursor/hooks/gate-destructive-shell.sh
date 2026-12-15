#!/usr/bin/env bash
# Hard gate for destructive / highest-risk git & gh commands.
# Normal git push and gh pr create are allowlisted in permissions.json and pass through here.
# Force push, merge, reset, clean, rebase, gh pr merge/delete still require explicit approval.
# Wired from beforeShellExecution (Allowlist + Auto-review).
set -euo pipefail

input="$(cat)"
cmd="$(python3 -c 'import json,sys; print(json.load(sys.stdin).get("command",""))' <<<"$input")"

python3 - "$cmd" <<'PY'
import json, re, sys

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


# Read-only; matcher uses merge(?!-base) but keep defense-in-depth.
if re.search(r"\bgit\s+merge-base\b", cmd):
    allow("gate-destructive-shell: read-only git merge-base")

if re.search(r"\bgit\s+push\b", cmd):
    if re.search(r"(?:--force(?:-with-lease)?\b|-f\b)", cmd):
        ask(
            "Force git push can overwrite remote history. Confirm before running.",
            "gate-destructive-shell: force push approval required: " + cmd[:240],
        )
    allow("gate-destructive-shell: non-force git push")

if re.search(r"\bgh\s+pr\s+create\b", cmd):
    allow("gate-destructive-shell: gh pr create")

if re.search(r"\bgit\s+reset\b", cmd):
    ask(
        "git reset can discard local commits or staging. Confirm before running.",
        "gate-destructive-shell: git reset approval required: " + cmd[:240],
    )

if re.search(r"\bgit\s+clean\b", cmd):
    ask(
        "git clean can delete untracked files. Confirm before running.",
        "gate-destructive-shell: git clean approval required: " + cmd[:240],
    )

if re.search(r"\bgit\s+rebase\b", cmd):
    ask(
        "git rebase rewrites history. Confirm before running.",
        "gate-destructive-shell: git rebase approval required: " + cmd[:240],
    )

if re.search(r"\bgit\s+merge\b", cmd):
    ask(
        "git merge can combine branches and create conflicts. Confirm before running.",
        "gate-destructive-shell: git merge approval required: " + cmd[:240],
    )

if re.search(r"\bgh\s+pr\s+merge\b", cmd):
    ask(
        "gh pr merge merges a pull request on GitHub. Confirm before running.",
        "gate-destructive-shell: gh pr merge approval required: " + cmd[:240],
    )

if re.search(r"\bgh\s+repo\s+delete\b", cmd):
    ask(
        "gh repo delete removes a remote repository. Confirm before running.",
        "gate-destructive-shell: gh repo delete approval required: " + cmd[:240],
    )

allow("gate-destructive-shell: no high-risk pattern")
PY