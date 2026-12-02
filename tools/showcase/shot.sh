#!/bin/sh
# Builds the market frame for each given style and renders it to a 3840x2160 PNG. Usage: shot.sh 2d mat mono
cd "$(dirname "$0")" || exit 1
for style in "$@"; do
  node gamla-stan.ts "$style" </dev/null || exit 1
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --window-size=1920,1080 --screenshot="$PWD/gamla-stan-$style.png" "file://$PWD/gamla-stan-$style.html" </dev/null >/dev/null 2>&1
done
