#!/bin/bash
set -eo pipefail

issues=$(cat issues/*.md 2>/dev/null || echo "No issues found")
commits=$(git log -n 5 --format="%H%n%ad%n%B---" --date=short 2>/dev/null || echo "No commits found")
prompt=$(cat ralph/prompt.md)

codex_args=(
  -a "${CODEX_APPROVAL:-never}"
  exec
  --sandbox "${CODEX_SANDBOX:-workspace-write}"
)

codex "${codex_args[@]}" \
  "Previous commits: $commits Issues: $issues $prompt"
