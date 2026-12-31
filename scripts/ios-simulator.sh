#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
xcodebuild -version
sdk=$(xcrun --sdk iphoneos --show-sdk-version)
if (( ${sdk%%.*} < 26 )); then echo 'Select Xcode 26 or newer'; exit 1; fi
npm run ios:check
plutil -lint ios/App/App/Info.plist ios/App/App/PrivacyInfo.xcprivacy
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release -destination 'generic/platform=iOS Simulator' -derivedDataPath ios/DerivedData CODE_SIGNING_ALLOWED=NO build
app=ios/DerivedData/Build/Products/Release-iphonesimulator/App.app
test -f "$app/PrivacyInfo.xcprivacy"
test -f "$app/public/index.html"
test -f "$app/Assets.car"
