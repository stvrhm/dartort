#!/bin/sh
# Prepares a fresh git worktree: installs the dependencies and the git hooks. T3 runs it when it
# creates a worktree; run it yourself with `sh scripts/setup-worktree.sh` when it didn't.
# It records its progress in `.setup-worktree-state` (running, ready or failed), because an agent
# in the sandbox can't see the process.
set -eu

here=$(git rev-parse --show-toplevel)
cd "$here"
state="$here/.setup-worktree-state"

echo running > "$state"
trap 'if [ "$(cat "$state")" != ready ]; then echo failed > "$state"; fi' EXIT

# Another pnpm version first on PATH switches to the version package.json pins, and that switch
# fails in the agent sandbox (ERR_PNPM_STORE_DIR_OPEN_OPERATION_LOCK). So look for a pnpm that
# already is the pinned version, such as Corepack's.
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
pinned=$(node -p 'require("./package.json").packageManager.split("@")[1].split("+")[0]')
pnpm=pnpm
old_ifs=$IFS
IFS=:
for directory in $PATH; do
  if [ -x "$directory/pnpm" ] && [ "$("$directory/pnpm" --version 2>/dev/null </dev/null)" = "$pinned" ]; then
    pnpm="$directory/pnpm"
    break
  fi
done
IFS=$old_ifs

"$pnpm" install --frozen-lockfile </dev/null
# The agent sandbox may not write .git/hooks; the hook is a convenience, so setup goes on.
sh scripts/install-hooks.sh || echo "setup-worktree: git hooks not installed; run sh scripts/install-hooks.sh outside the sandbox." >&2

echo ready > "$state"
echo "setup-worktree: ready ($here)"
