#!/usr/bin/env bash
# Run one Agent shell command in its own process group, under a hard ceiling.
# Records the process-group leader so reap-session-tails.sh can stop it when
# the conversation turn ends. The ceiling is the backstop when that hook does
# not run. This wrapper does not know or care what the command is.
# Usage: FT_AGENT_CONV_ID=… FT_AGENT_TRACK_ROOT=… track-and-run.sh <base64-cmd>
set -u

if [ -z "${FT_AGENT_SETSID:-}" ]; then
  export FT_AGENT_SETSID=1
  if command -v setsid >/dev/null 2>&1; then
    exec setsid /bin/bash "$0" "$@"
  fi
  exec /usr/bin/python3 -c 'import os,sys; os.setsid(); os.execv("/bin/bash", ["/bin/bash", sys.argv[1], *sys.argv[2:]])' "$0" "$@"
fi

CEILING_SEC="${FT_AGENT_CMD_CEILING_SEC:-1200}"
cid="${FT_AGENT_CONV_ID:-}"
root="${FT_AGENT_TRACK_ROOT:-}"
b64="${1:-}"

if [ -z "$b64" ]; then
  echo "track-and-run: missing command" >&2
  exit 64
fi

cmd="$(/usr/bin/python3 -c 'import sys,base64; print(base64.b64decode(sys.argv[1]).decode())' "$b64")"
pidfile=""

if [ -n "$cid" ] && [ -n "$root" ]; then
  safe="$(printf '%s' "$cid" | tr -c 'A-Za-z0-9_.-' '_')"
  dir="$root/$safe"
  mkdir -p "$dir"
  pidfile="$dir/$$.pid"
  lstart="$(ps -p $$ -o lstart= | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
  printf '%s\n%s\n' "$$" "$lstart" >"$pidfile"
fi

/usr/bin/timeout -k 10 "$CEILING_SEC" /bin/bash -c "$cmd"
code=$?
if [ -n "$pidfile" ]; then
  rm -f "$pidfile"
fi
exit "$code"
