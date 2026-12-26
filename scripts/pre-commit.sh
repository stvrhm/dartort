#!/bin/sh
# The pre-commit check: lints and format-checks the staged files that `pnpm lint` and
# `pnpm format:check` cover, so an error shows up at the commit instead of in CI.
# `scripts/install-hooks.sh` (run by `scripts/setup-worktree.sh`) installs it. It reads the files
# as they are in the working tree, so a partly staged file is checked with its unstaged changes.
# Skip it once with `git commit --no-verify`.
set -eu

files=$(git diff --cached --name-only --diff-filter=ACMR -- app scripts test index.html)
[ -z "$files" ] && exit 0

if [ ! -x node_modules/.bin/oxlint ]; then
  echo "pre-commit: node_modules is missing; run sh scripts/setup-worktree.sh, or commit with --no-verify." >&2
  exit 1
fi

# shellcheck disable=SC2086 # One file per word; the paths have no spaces.
node_modules/.bin/oxlint --max-warnings=0 --no-error-on-unmatched-pattern $files
# shellcheck disable=SC2086
node_modules/.bin/oxfmt --check --no-error-on-unmatched-pattern $files
