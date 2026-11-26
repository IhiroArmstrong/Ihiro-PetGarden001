#!/usr/bin/env bash
export AUDIT_EVENT=subagentStart
exec "$(dirname "$0")/agent_audit_log.sh"