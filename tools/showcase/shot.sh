#!/bin/sh
# Builds a still for each given style and renders it to a 3840x2160 PNG. Usage: shot.sh <gamla-stan|bookshop> 2d mat mono
cd "$(dirname "$0")" || exit 1
scene=$1; shift
for style in "$@"; do
  node "$scene.ts" "$style" </dev/null || exit 1
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --window-size=1920,1080 --screenshot="$PWD/$scene-$style.png" "file://$PWD/$scene-$style.html" </dev/null >/dev/null 2>&1
done
