#!/usr/bin/env bash
# GitHub-hosted Ubuntu runners already have most Chromium dependencies.
# Avoid apt entirely when the pinned Playwright browser can launch.
set -euo pipefail

launch_check() {
  node --input-type=module -e 'import {chromium} from "playwright"; const browser=await chromium.launch(); await browser.close();'
}

for attempt in 1 2 3; do
  if npx playwright install chromium; then break; fi
  if [ "$attempt" -eq 3 ]; then exit 1; fi
  sleep "$((attempt * 10))"
done
if launch_check; then exit 0; fi

# Only on ephemeral GitHub-hosted Ubuntu runners: the optional Microsoft
# package feed is unrelated to Playwright and can return HTTP 403, blocking
# apt update for every repository. Temporarily remove its dedicated source
# files while installing Chromium libraries; never bypass signature checks.
backup=""
restore_sources() {
  if [ -n "$backup" ]; then
    for source in "$backup"/*; do
      [ -f "$source" ] || continue
      sudo mv "$source" /etc/apt/sources.list.d/
    done
    rmdir "$backup"
  fi
}
trap restore_sources EXIT
if [ "${GITHUB_ACTIONS:-}" = true ] && [ "${RUNNER_ENVIRONMENT:-}" = github-hosted ] && [ "${RUNNER_OS:-}" = Linux ]; then
  backup="$(mktemp -d)"
  for source in /etc/apt/sources.list.d/microsoft-prod.list /etc/apt/sources.list.d/microsoft-prod.sources; do
    if [ -f "$source" ] && grep -q 'packages.microsoft.com/ubuntu/' "$source"; then
      sudo mv "$source" "$backup/"
    fi
  done
fi
for attempt in 1 2 3; do
  if npx playwright install-deps chromium && launch_check; then exit 0; fi
  if [ "$attempt" -lt 3 ]; then sleep "$((attempt * 10))"; fi
done
exit 1
