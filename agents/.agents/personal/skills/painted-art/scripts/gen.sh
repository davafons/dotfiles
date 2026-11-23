#!/bin/bash
# gen.sh name cloudcolour [extra-image]
set -euo pipefail
name=$1; cloud=$2; img=${3:-}
art=$PWD
prompts=$(cd "$(dirname "$0")/../prompts" && pwd)
mkdir -p raw logs
out="$art/raw/$name.png"
p=$(cat "$prompts/common.txt" "$prompts/$name.txt")
p=${p//OUTPUT_PATH/"$out"}
p=${p//CLOUD_COLOUR/"$cloud"}
if [[ -n "$img" ]]; then set -- -i "$img"; else set --; fi
codex exec --skip-git-repo-check -s workspace-write -C "$art" "$@" "$p" > "logs/$name.log" 2>&1 < /dev/null
test -s "$out"
printf '%s\n' "$out"
