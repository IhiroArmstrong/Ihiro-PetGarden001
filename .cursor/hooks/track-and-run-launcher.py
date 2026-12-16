#!/usr/bin/env python3
"""Front door for track-and-run.sh so Cursor's allowlist sees `python3` first.

Agent shells are wrapped as:
  FT_AGENT_CONV_ID=… FT_AGENT_TRACK_ROOT=… python3 …/track-and-run-launcher.py <base64>

Cursor 3.34+ strips leading env assignments before terminalAllowlist prefix match.
"""
from __future__ import annotations

import os
import sys


def main() -> None:
    if len(sys.argv) != 2:
        print("track-and-run-launcher: expected one base64 argument", file=sys.stderr)
        raise SystemExit(64)
    hook_dir = os.path.dirname(os.path.abspath(__file__))
    runner = os.path.join(hook_dir, "track-and-run.sh")
    os.execv("/bin/bash", ["/bin/bash", runner, sys.argv[1]])


if __name__ == "__main__":
    main()