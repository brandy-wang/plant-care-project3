#!/usr/bin/env bash
# PostToolUse hook (Edit|Write|MultiEdit): format the file Claude just changed with Prettier,
# so every agent edit matches the repo style without a separate formatting pass.
input=$(cat)
file=$(node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).tool_input.file_path||"")}catch{}})' <<<"$input")
case "$file" in
  *.ts|*.tsx|*.js|*.mjs|*.json|*.css) ;;
  *) exit 0 ;;
esac
[ -f "$file" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" && npx --no-install prettier --write --log-level warn "$file" >/dev/null 2>&1
exit 0
