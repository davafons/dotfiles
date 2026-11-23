#!/bin/bash
# usage: gen_dark.sh name "night description"
set -euo pipefail
name=$1; desc=$2
mkdir -p logs
src="$PWD/raw/$name.png"
out="$PWD/raw/$name-dark.png"
p="Use your image generation tool to EDIT the attached image (keep the exact same composition, scenery, shapes, framing and medium/style) into a night-time version for a website's dark theme. Then copy the generated PNG to $out (create the folder if needed). Do not write code or other files. Reply with the output path only.

Changes: $desc
The cloud bank at the bottom keeps exactly the same silhouette and position, but becomes one flat, solid, very dark neutral charcoal colour #141414 with no shading, filling the bottom of the image to the bottom edge completely. Keep the result low in contrast and calm, so white heading text can sit on the upper sky. Limited palette: very dark Vandar Poel's Blue #064F6E family, deep near-black indigo, muted Ivory Buff #EBD3A2 and Burnt Sienna #AE5224 accents, Cobalt Green #96D1AA only very dimmed. No glow effects, no glossy lighting, no stars spam, no neon. Keep the hand-made texture of the medium."
test -s "$src"
codex exec --skip-git-repo-check -s workspace-write -i "$src" -C "$PWD" "$p" > "logs/$name-dark.log" 2>&1 < /dev/null
test -s "$out"
printf '%s\n' "$out"
