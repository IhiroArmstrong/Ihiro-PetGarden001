#!/bin/bash
# Copy checks from a repair commit onto a merge parent and run them.
# Exit 1 from the test runner = expected RED (check locked the bug).
# Exit 0 = INVALID (green on pre-fix source).
# Non-zero from node import / missing module = CANNOT_LOAD (not green).
set -u
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PARENT="${1:?parent sha}"
SOURCE="${2:?source sha with the new checks}"
LABEL="${3:?label}"
shift 3
DEST="/tmp/ft-column3-${LABEL}"
NM="${ROOT}/focus-tiger/node_modules"
if git -C "${ROOT}" worktree list --porcelain 2>/dev/null | grep -F "worktree ${DEST}" >/dev/null; then
  git -C "${ROOT}" worktree remove --force "${DEST}"
fi
rm -rf "${DEST}"
git -C "${ROOT}" worktree add --detach "${DEST}" "${PARENT}"
if [[ -d "${NM}" ]]; then
  ln -sfn "${NM}" "${DEST}/focus-tiger/node_modules"
fi
copied=()
for rel in "$@"; do
  mkdir -p "$(dirname "${DEST}/${rel}")"
  git -C "${ROOT}" show "${SOURCE}:${rel}" > "${DEST}/${rel}"
  copied+=("${rel#focus-tiger/}")
done
cd "${DEST}/focus-tiger"
set +e
if [[ "${copied[0]}" == e2e/* ]]; then
  echo "This script is unit-only. Use Playwright separately for e2e."
  exit 2
fi
node --test "${copied[@]}"
code=$?
set -e
echo "COLUMN3 label=${LABEL} parent=${PARENT} node_test_exit=${code}"
exit "${code}"
