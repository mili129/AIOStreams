#!/bin/bash
# Build "AIOStreams Mili" (fork mili129/AIOStreams, ramura mili) in containerul aio-android-build.
# Rezultat: ~/android-build/aiostreams/out/aiostreams-mili-armeabi-v7a.apk (Mi Box = 32-bit).
# Rulare: ~/android-build/aiostreams/build.sh   (INSPECT=true pentru WebView depanabil prin adb, la masuratori)
set -euo pipefail
B=$HOME/android-build
SRC=$HOME/aiostreams-app
OUT=$B/aiostreams/out
mkdir -p "$OUT" "$B/aiostreams/cache/gradle" "$B/aiostreams/cache/pnpm" "$B/aiostreams/cache/cargo-registry"
# versionCode ca la upstream: minute de la 2024-01-01 (UTC), ca un build nou sa se instaleze peste cel vechi
VC=$(( ( $(date -u +%s) - $(date -u -d 2024-01-01 +%s) ) / 60 ))
docker run --rm --user "$(id -u):$(id -g)" \
  -e HOME=/tmp/home \
  -e ANDROID_HOME=/sdk -e JAVA_HOME=/jdk -e GRADLE_USER_HOME=/cache/gradle \
  -e npm_config_store_dir=/cache/pnpm -e COREPACK_HOME=/tmp/home/corepack -e COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
  -e CARGO_HOME=/opt/cargo -e RUSTUP_HOME=/opt/rustup \
  --env-file "$B/aiostreams/keystore/signing.env" \
  -v "$SRC:/src" -v "$B/sdk:/sdk" -v "$B/jdk:/jdk:ro" -v "$B/aiostreams/keystore:/keystore:ro" \
  -v "$B/aiostreams/cache:/cache" -v "$B/aiostreams/cache/cargo-registry:/opt/cargo/registry" \
  -w /src aio-android-build:1 bash -c "
    set -euo pipefail
    mkdir -p /tmp/home
    pnpm install --frozen-lockfile
    pnpm -F @aiostreams/web build:standalone
    cd packages/android
    ./gradlew --no-daemon :app:assembleRelease -Paiostreams.versionCode=$VC -Paiostreams.inspectable=${INSPECT:-false}
  "
APK=$(ls "$SRC"/packages/android/app/build/outputs/apk/release/*armeabi-v7a*.apk | head -1)
cp "$APK" "$OUT/aiostreams-mili-armeabi-v7a.apk"
echo "APK: $OUT/aiostreams-mili-armeabi-v7a.apk (versionCode $VC)"
