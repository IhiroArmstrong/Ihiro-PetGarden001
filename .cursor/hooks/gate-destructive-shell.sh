#!/usr/bin/env bash
# Hard gate for destructive / highest-risk git & gh commands.
# Split compound shells (&& || ; | newline); peel wrappers; scan every git/gh in the segment.
# Any high-risk unit => ask. ANSI-C $'...' is decoded before classification.
# Normal git push, gh pr create, and read-only git merge-base may pass.
# Force / delete / mirror push, merge, reset, clean, rebase, gh pr merge, repo delete => ask.
# Wired from beforeShellExecution (Allowlist + Auto-review).
set -euo pipefail

HOOK_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
input="$(cat)"
if ! input="$(printf '%s' "$input" | python3 "$HOOK_DIR/unwrap_tracked_json.py")"; then
  python3 -c 'import json; print(json.dumps({"permission":"ask","user_message":"Could not read the wrapped agent command. Confirm before running.","agent_message":"gate-destructive-shell: track-and-run payload did not decode"}))'
  exit 0
fi
cmd="$(python3 -c 'import json,sys; print(json.load(sys.stdin).get("command",""))' <<<"$input")"

python3 - "$cmd" <<'PY'
import json, os, re, shlex, sys

cmd = sys.argv[1]

SHELL_NAMES = {"bash", "sh", "zsh", "ksh", "dash"}
WRAPPER_ONCE = {"command", "builtin", "exec"}
FORCE_LONG = (
    "--force",
    "--force-with-lease",
    "--force-if-includes",
    "--delete",
    "--mirror",
    "--prune",
)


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


def base(tok):
    return os.path.basename(tok.rstrip("/")) if tok else ""


def read_dollar_paren(s, start):
    """start at '$'. Return (inner, index_after) or None."""
    if start + 1 >= len(s) or s[start + 1] != "(":
        return None
    depth = 1
    j = start + 2
    while j < len(s) and depth:
        if s.startswith("$(", j):
            depth += 1
            j += 2
            continue
        ch = s[j]
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
        j += 1
    if depth != 0:
        return s[start + 2 :], len(s)
    return s[start + 2 : j - 1], j


def extract_subs(text):
    inners = []
    outer = []
    i = 0
    while i < len(text):
        if text.startswith("$(", i):
            got = read_dollar_paren(text, i)
            if got:
                inner, nxt = got
                inners.append(inner)
                outer.append(" x ")
                i = nxt
                continue
        if text[i] == "`":
            k = text.find("`", i + 1)
            if k != -1:
                inners.append(text[i + 1 : k])
                outer.append(" x ")
                i = k + 1
                continue
        outer.append(text[i])
        i += 1
    return inners, "".join(outer)


_ANSI_C = re.compile(r"\$'((?:\\.|[^'])*)'")


def _ansi_unescape(inner):
    out = []
    i = 0
    while i < len(inner):
        if inner[i] != "\\" or i + 1 == len(inner):
            out.append(inner[i])
            i += 1
            continue
        n = inner[i + 1]
        simple = {
            "n": "\n",
            "t": "\t",
            "r": "\r",
            "a": "\a",
            "b": "\b",
            "f": "\f",
            "v": "\v",
            "'": "'",
            '"': '"',
            "\\": "\\",
            "?": "?",
        }
        if n in simple:
            out.append(simple[n])
            i += 2
            continue
        if n == "x":
            hexpart = inner[i + 2 : i + 4]
            if re.fullmatch(r"[0-9A-Fa-f]{2}", hexpart):
                out.append(chr(int(hexpart, 16)))
                i += 4
                continue
        if n in "01234567":
            j = i + 1
            octal = ""
            while j < len(inner) and len(octal) < 3 and inner[j] in "01234567":
                octal += inner[j]
                j += 1
            out.append(chr(int(octal, 8)))
            i = j
            continue
        out.append(n)
        i += 2
    return "".join(out)


def decode_ansi_c_quotes(text):
    def repl(match):
        decoded = _ansi_unescape(match.group(1))
        return "'" + decoded.replace("'", "'\\''") + "'"

    cur = text
    for _ in range(8):
        nxt = _ANSI_C.sub(repl, cur)
        if nxt == cur:
            return cur
        cur = nxt
    return cur


def strip_outer_parens(s):
    s = s.strip()
    while s.startswith("("):
        depth = 0
        end = None
        for i, ch in enumerate(s):
            if ch == "(":
                depth += 1
            elif ch == ")":
                depth -= 1
                if depth == 0:
                    end = i
                    break
        if end is None or end != len(s) - 1:
            break
        s = s[1:end].strip()
    return s


def peel_wrappers(tokens):
    tokens = list(skip_env_assignments(tokens))
    for _ in range(24):
        if not tokens:
            return "tokens", tokens
        name = base(tokens[0])
        if name in WRAPPER_ONCE:
            i = 1
            while i < len(tokens) and tokens[i].startswith("-") and tokens[i] != "--":
                i += 1
            if i < len(tokens) and tokens[i] == "--":
                i += 1
            tokens = tokens[i:]
            continue
        if name == "sudo":
            i = 1
            while i < len(tokens):
                t = tokens[i]
                if t == "--":
                    i += 1
                    break
                if t in ("-u", "-g", "-h", "-C", "-D", "-R", "-T"):
                    i += 2
                    continue
                if t.startswith("-"):
                    i += 1
                    continue
                break
            tokens = tokens[i:]
            continue
        if name == "env":
            i = 1
            while i < len(tokens):
                t = tokens[i]
                if t in ("-u", "-C", "-S") or t.startswith("--unset"):
                    i += 2
                    continue
                if t.startswith("-"):
                    i += 1
                    continue
                if re.match(r"^[A-Za-z_][A-Za-z0-9_]*=", t):
                    i += 1
                    continue
                break
            tokens = tokens[i:]
            continue
        if name in SHELL_NAMES:
            i = 1
            while i < len(tokens):
                t = tokens[i]
                if t in ("-c", "-lc", "-cl", "-ic", "-ci"):
                    if i + 1 < len(tokens):
                        return "script", tokens[i + 1]
                    break
                if t.startswith("-") and not t.startswith("--") and "c" in t[1:]:
                    if i + 1 < len(tokens):
                        return "script", tokens[i + 1]
                    break
                if t.startswith("-"):
                    i += 1
                    continue
                break
            break
        break
    return "tokens", tokens


def git_verb_and_args(tokens):
    tokens = skip_env_assignments(tokens)
    if not tokens or base(tokens[0]) != "git":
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


def is_risky_git_push(args):
    i = 0
    positionals = []
    while i < len(args):
        a = args[i]
        if a == "--":
            positionals.extend(args[i + 1 :])
            break
        if (
            a in FORCE_LONG
            or a.startswith("--force-with-lease=")
            or a.startswith("--force-if-includes=")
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


def risk_git(verb, args):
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
    if verb == "push" and is_risky_git_push(args):
        return "This git push can force, delete, or overwrite remote refs. Confirm before running."
    return None


def risk_gh(gh):
    if len(gh) >= 2 and gh[0] == "pr" and gh[1] == "merge":
        return "gh pr merge merges a pull request on GitHub. Confirm before running."
    if len(gh) >= 2 and gh[0] == "repo" and gh[1] == "delete":
        return "gh repo delete removes a remote repository. Confirm before running."
    return None


def tokens_risk(tokens):
    """Any git/gh in the segment counts, not only the first word."""
    for i, tok in enumerate(tokens):
        name = base(tok)
        if name == "git":
            verb, args = git_verb_and_args(tokens[i:])
            reason = risk_git(verb, args)
            if reason:
                return reason
        elif name == "gh":
            reason = risk_gh(tokens[i + 1 :])
            if reason:
                return reason
    return None


reasons = []


def walk(text, depth=0):
    if not text or not text.strip() or depth > 16:
        return
    text = decode_ansi_c_quotes(text)
    inners, blanked = extract_subs(text)
    for inner in inners:
        walk(inner, depth + 1)
    text = blanked.strip()
    if not text:
        return
    stripped = strip_outer_parens(text)
    if stripped != text:
        walk(stripped, depth + 1)
        return
    segs = split_segments(text)
    if len(segs) > 1:
        for seg in segs:
            walk(seg, depth + 1)
        return
    seg = segs[0] if segs else text
    inner = strip_outer_parens(seg)
    if inner != seg:
        walk(inner, depth + 1)
        return
    kind, payload = peel_wrappers(tokenize(seg))
    if kind == "script":
        walk(payload, depth + 1)
        return
    for tok in payload:
        if re.search(r"[\s;|&\n]", tok):
            walk(tok, depth + 1)
    reason = tokens_risk(payload)
    if reason:
        reasons.append(reason)


walk(cmd)

if reasons:
    ask(
        reasons[0],
        "gate-destructive-shell: approval required for: " + cmd[:240],
    )

allow("gate-destructive-shell: no high-risk segment")
PY
