#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
app=ios/DerivedData/Build/Products/Release-iphonesimulator/App.app
test -d "$app" || { echo 'Run bash scripts/ios-simulator.sh first'; exit 1; }
device=${1:-booted}
xcrun simctl install "$device" "$app"
xcrun simctl launch "$device" com.kokilux.looparcade
mkdir -p screenshots
for name in board combo themes wardrobe clear; do
  read -rp "Show $name in Simulator, then press Return: " answer
  xcrun simctl io "$device" screenshot "screenshots/$name.png"
  sips -g pixelWidth -g pixelHeight "screenshots/$name.png"
done
