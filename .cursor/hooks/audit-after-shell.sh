#!/usr/bin/env bash
export AUDIT_EVENT=afterShellExecution
exec "$(dirname "$0")/agent_audit_log.sh"