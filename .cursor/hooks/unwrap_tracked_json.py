#!/usr/bin/env python3
"""Rewrite hook stdin JSON so `command` is the inner track-and-run payload.

Agent shells are wrapped as:
  FT_AGENT_CONV_ID=… FT_AGENT_TRACK_ROOT=… python3 …/track-and-run-launcher.py <base64>
  (legacy: … /bin/bash …/track-and-run.sh <base64>)
Security hooks must judge the decoded command. A wrapper that cannot be
decoded exits 3 so the caller can fail closed.
"""
import base64
import json
import shlex
import sys


class UnwrapError(Exception):
    pass


_WRAPPER_SUFFIXES = ("track-and-run-launcher.py", "track-and-run.sh")


def _is_tracked_wrapper(cmd: str) -> bool:
    if "FT_AGENT_CONV_ID=" not in cmd:
        return False
    return any(suffix in cmd for suffix in _WRAPPER_SUFFIXES)


def _unwrap_once(cmd):
    if not _is_tracked_wrapper(cmd):
        return cmd
    try:
        tokens = shlex.split(cmd, posix=True)
    except ValueError as exc:
        raise UnwrapError("track-and-run wrapper could not be parsed") from exc
    for i, tok in enumerate(tokens):
        if any(tok.endswith(suffix) for suffix in _WRAPPER_SUFFIXES) and i + 1 < len(tokens):
            try:
                inner = base64.b64decode(tokens[i + 1], validate=True).decode()
            except Exception as exc:
                raise UnwrapError("track-and-run payload did not decode") from exc
            if not inner.strip():
                raise UnwrapError("track-and-run payload was empty")
            return inner
    raise UnwrapError("track-and-run wrapper had no payload")


def unwrap_command(cmd):
    seen = 0
    if not cmd.lstrip().startswith("FT_AGENT_CONV_ID="):
        return cmd
    while _is_tracked_wrapper(cmd):
        cmd = _unwrap_once(cmd)
        seen += 1
        if seen > 4:
            raise UnwrapError("track-and-run wrapper nested too deep")
    return cmd


def main():
    raw = sys.stdin.read()
    if not raw.strip():
        sys.stdout.write(raw)
        return
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        sys.stdout.write(raw)
        return
    if isinstance(data, dict) and isinstance(data.get("command"), str):
        try:
            data["command"] = unwrap_command(data["command"])
        except UnwrapError as exc:
            sys.stderr.write("unwrap_tracked_json: %s\n" % exc)
            sys.exit(3)
    sys.stdout.write(json.dumps(data, ensure_ascii=False))


if __name__ == "__main__":
    main()
