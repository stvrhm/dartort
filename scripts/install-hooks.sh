#!/bin/sh
# Installs the repo's git hooks into the shared hooks directory, for the main checkout and every
# worktree. Each hook is a shim that runs the committing checkout's own copy of the script, so a
# branch that changes the check runs its own version.
set -eu

hooks="$(git rev-parse --path-format=absolute --git-common-dir)/hooks"
mkdir -p "$hooks"
cat > "$hooks/pre-commit" <<'HOOK'
#!/bin/sh
script="$(git rev-parse --show-toplevel)/scripts/pre-commit.sh"
[ -f "$script" ] || exit 0
exec sh "$script"
HOOK
chmod +x "$hooks/pre-commit"
echo "install-hooks: pre-commit installed in $hooks"
