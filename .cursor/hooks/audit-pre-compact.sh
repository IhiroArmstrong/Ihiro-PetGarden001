#!/usr/bin/env bash
export AUDIT_EVENT=preCompact
exec "$(dirname "$0")/agent_audit_log.sh"