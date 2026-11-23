#!/bin/bash
# checkbg.sh keyed.png name : composite on white and near-black, full + 2x zoom of the lower edge
set -euo pipefail
k=$1; n=$2
mkdir -p preview
magick "$k" -background white -flatten -resize 768x "preview/$n-onwhite.jpg"
magick "$k" -background '#0d0d0d' -flatten -resize 768x "preview/$n-onblack.jpg"
magick "$k" -background white -flatten -crop 600x260+500+740 +repage -resize 200% "preview/$n-zw.jpg"
magick "$k" -background '#0d0d0d' -flatten -crop 600x260+500+740 +repage -resize 200% "preview/$n-zb.jpg"
magick \( "preview/$n-onwhite.jpg" "preview/$n-onblack.jpg" -append \) \( "preview/$n-zw.jpg" "preview/$n-zb.jpg" -append -resize x1024 \) +append -resize 1500x "preview/$n-check.jpg"
