#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
CERT_NAME="${CHIIKAWA_SIGN_IDENTITY:-Chiikawa Pet Local Dev}"
TARGET_APP="/Applications/Chiikawa Pet.app"

export PATH="$HOME/.cargo/bin:$PATH"
cd "$APP_DIR"

pkill -f "Chiikawa Pet.app/Contents/MacOS/chiikawa-pet" || true
sleep 0.4

npm run tauri:build -- --bundles app

rm -rf "$TARGET_APP"
cp -R "src-tauri/target/release/bundle/macos/Chiikawa Pet.app" "$TARGET_APP"
xattr -cr "$TARGET_APP"

# Sign with stable local certificate if present so macOS Input Monitoring (TCC) persists across rebuilds!
CERT_HASH=$(security find-identity -p codesigning 2>/dev/null | awk -v name="$CERT_NAME" '$0 ~ name { print $2; exit }')
if [ -n "${CERT_HASH:-}" ]; then
  echo "Signing $TARGET_APP with stable local identity: $CERT_NAME ($CERT_HASH)"
  codesign --force --deep --sign "$CERT_HASH" --identifier "com.luckymlb.chiikawapet" "$TARGET_APP"
else
  echo "Local signing identity '$CERT_NAME' not found; keeping default ad-hoc signature."
fi

codesign -dvv "$TARGET_APP" 2>&1 | grep -E "Identifier|Authority|Signature|CDHash" || true
open "$TARGET_APP"
