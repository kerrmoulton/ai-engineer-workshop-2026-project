#!/bin/bash
set -eo pipefail

if [ -z "$1" ]; then
  echo "Usage: $0 <iterations>"
  exit 1
fi

# Codex JSONL emits assistant text as:
# {"type":"item.completed","item":{"type":"agent_message","text":"..."}}
stream_text='select(.type == "item.completed" and .item.type == "agent_message") | .item.text // empty | gsub("\n"; "\r\n") | . + "\r\n\n"'
final_result='select(.type == "item.completed" and .item.type == "agent_message") | .item.text // empty'

for ((i=1; i<=$1; i++)); do
  tmpfile=$(mktemp)
  trap "rm -f $tmpfile" EXIT

  commits=$(git log -n 5 --format="%H%n%ad%n%B---" --date=short 2>/dev/null || echo "No commits found")
  issues=$(cat issues/*.md 2>/dev/null || echo "No issues found")
  prompt=$(cat ralph/prompt.md)
  codex_args=(
    -a "${CODEX_APPROVAL:-never}"
    exec
    --json
    --sandbox "${CODEX_SANDBOX:-workspace-write}"
  )

  echo "=== Codex AFK iteration $i / $1 ==="

  codex "${codex_args[@]}" \
    "Previous commits: $commits Issues: $issues $prompt" \
  | grep --line-buffered '^{' \
  | tee "$tmpfile" \
  | jq --unbuffered -rj "$stream_text"

  result=$(jq -r "$final_result" "$tmpfile")

  if [[ "$result" == *"<promise>NO MORE TASKS</promise>"* ]]; then
    echo "Codex AFK complete after $i iteration(s)."
    exit 0
  fi
done
