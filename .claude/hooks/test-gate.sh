#!/usr/bin/env bash
# Stop hook (quality gate): Claude may not finish its turn while unit tests fail.
# Exit code 2 blocks the stop and sends the failure back to Claude to fix.
input=$(cat)
active=$(node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).stop_hook_active?"1":"")}catch{}})' <<<"$input")
[ -n "$active" ] && exit 0   # already retried once this turn: don't loop forever
cd "$CLAUDE_PROJECT_DIR" || exit 0
# Only gate when source files changed since the last commit (tracked or new).
[ -z "$(git status --porcelain -- src)" ] && exit 0
if ! out=$(npx --no-install vitest run --reporter=dot 2>&1); then
  echo "Unit tests are failing. Fix them before finishing:" >&2
  echo "$out" | tail -40 >&2
  exit 2
fi
exit 0
