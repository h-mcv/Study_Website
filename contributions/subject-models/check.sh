#!/bin/sh
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
if [ -x "$root/node_modules/.bin/tsc" ]; then
  compiler="$root/node_modules/.bin/tsc"
elif command -v tsc >/dev/null 2>&1; then
  compiler=$(command -v tsc)
else
  printf '%s\n' 'TypeScript compiler unavailable. Use the existing repository installation.' >&2
  exit 1
fi
temp=$(mktemp -d)
trap 'rm -rf -- "$temp"' EXIT HUP INT TERM
"$compiler" --strict --target ES2022 --module commonjs --moduleResolution node --outDir "$temp" "$root"/contributions/subject-models/*.ts
for name in models chemistry music lab accounting-diagram assessment exam-time focus-timer statistics chart-data math-notation practice-set exam-session mistake-patterns study-plan; do
  node "$temp/$name.check.js"
done
