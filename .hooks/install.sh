#!/bin/sh
set -eu

root=$(git rev-parse --show-toplevel)
hooks=$(git rev-parse --git-path hooks)
mkdir -p "$hooks"
target="$hooks/commit-msg"
if [ -e "$target" ] || [ -L "$target" ]; then
  printf 'Hook already exists: %s\n' "$target" >&2
  exit 1
fi
ln -s "$root/.hooks/commit-msg" "$target"
printf 'Installed commit-msg hook at %s\n' "$target"
