#!/bin/sh
# Compile the independent React contribution with the existing checkout's compiler.
# Does not install packages, change project configuration, emit files or deploy.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
cd "$root"
if [ -x "$root/node_modules/.bin/tsc" ]; then
  compiler="$root/node_modules/.bin/tsc"
else
  printf '%s\n' 'No root TypeScript installation. Run the existing project install or use its workspace compiler and adapt this command.' >&2
  exit 1
fi
printf '%s\n' 'Checking model logic with the existing TypeScript compiler...'
sh "$root/contributions/subject-models/check.sh"
printf '%s\n' 'Type-checking the isolated React contribution (React, KaTeX and MathLive must already resolve)...'
"$compiler" --noEmit --strict --skipLibCheck --target ES2022 --module ESNext --moduleResolution bundler --jsx react-jsx --lib ES2022,DOM,DOM.Iterable --esModuleInterop "$root"/contributions/react-ui/*.tsx
printf '%s\n' 'Checking the catalogue with the TypeScript parser...'
node "$root/contributions/react-ui/check-catalogue.mjs"
printf '%s\n' 'Standalone checks complete. Still run the actual application compiler, lint, builds and browser suite.'
