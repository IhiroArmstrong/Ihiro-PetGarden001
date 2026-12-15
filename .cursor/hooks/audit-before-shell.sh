#!/usr/bin/env bash
# Logs gated / heavy shell commands before execution (see hooks.json matcher).
export AUDIT_EVENT=beforeShellExecution
exec "$(dirname "$0")/agent_audit_log.sh"