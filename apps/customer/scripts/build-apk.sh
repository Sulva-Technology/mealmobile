#!/usr/bin/env bash
# Builds a signed release APK for Meal Direct (customer).
#
# Required environment:
#   ANDROID_HOME                    Android SDK (platform 37, build-tools, NDK)
#   MD_KEYSTORE_PATH                absolute path to your .jks upload key
#   MD_KEYSTORE_PASSWORD            keystore password
#   MD_KEY_ALIAS                    key alias (default: mdadmin)
#   MD_KEY_PASSWORD                 key password (default: keystore password)
#
# Keep the same keystore forever: Android only installs an update over an
# existing app when both are signed with the same key.
set -euo pipefail
cd "$(dirname "$0")/.."

: "${ANDROID_HOME:?Set ANDROID_HOME to your Android SDK}"
: "${MD_KEYSTORE_PATH:?Set MD_KEYSTORE_PATH to your .jks file}"
: "${MD_KEYSTORE_PASSWORD:?Set MD_KEYSTORE_PASSWORD}"
ALIAS="${MD_KEY_ALIAS:-mdadmin}"
KEYPASS="${MD_KEY_PASSWORD:-$MD_KEYSTORE_PASSWORD}"

npx expo prebuild -p android --clean --no-install

echo "sdk.dir=${ANDROID_HOME}" > android/local.properties
umask 077
cat > android/keystore.properties <<PROPS
storeFile=${MD_KEYSTORE_PATH}
storePassword=${MD_KEYSTORE_PASSWORD}
keyAlias=${ALIAS}
keyPassword=${KEYPASS}
PROPS

(cd android && ./gradlew assembleRelease --no-daemon)

VERSION=$(node -p "require('./app.json').expo.version")
mkdir -p dist
OUT="dist/md-customer-${VERSION}.apk"
cp android/app/build/outputs/apk/release/app-release.apk "$OUT"
rm -f android/keystore.properties
echo "APK: $(pwd)/$OUT"
