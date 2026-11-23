#!/bin/bash
# usage: edit.sh src outname promptfile
set -euo pipefail
prompts=$(cd "$(dirname "$0")/../../prompts/footer" && pwd)
mkdir -p raw logs
ref="$PWD/raw/$1.png"; name=$2
out="$PWD/raw/$name.png"
p=$(cat "$prompts/$3")
p=${p//OUTPUT_PATH/"$out"}
test -s "$ref"
codex exec --skip-git-repo-check -s workspace-write -i "$ref" -C "$PWD" "$p" > "logs/$name.log" 2>&1 < /dev/null
test -s "$out"
printf '%s\n' "$out"
