#!/usr/bin/env bash
set -euo pipefail

# 校验构建产物 Payload/ThaiCards.app/Info.plist 必填键，缺一即失败。
PLIST="${1:-}"
if [[ -z "$PLIST" || ! -f "$PLIST" ]]; then
  echo "ERROR: Info.plist not found at: ${PLIST:-<empty>}" >&2
  exit 1
fi

PB="/usr/libexec/PlistBuddy"
REQUIRED_KEYS=(
  "CFBundleDisplayName"
  "CFBundleShortVersionString"
  "CFBundleVersion"
  "UILaunchScreen"
  "UISupportedInterfaceOrientations"
  "UIApplicationSceneManifest"
)

echo "=== Verifying built Info.plist: $PLIST ==="
MISSING=0
for key in "${REQUIRED_KEYS[@]}"; do
  if "$PB" -c "Print :$key" "$PLIST" >/dev/null 2>&1; then
    VAL="$("$PB" -c "Print :$key" "$PLIST" | tr '\n' ' ' | sed 's/  */ /g')"
    echo "OK   $key = $VAL"
  else
    echo "FAIL Missing required key: $key" >&2
    MISSING=1
  fi
done

# 确认未携带多余的敏感权限声明（与 PrivacyInfo.xcprivacy 对齐）
FORBIDDEN_KEYS=(
  "NSCameraUsageDescription"
  "NSMicrophoneUsageDescription"
  "NSPhotoLibraryUsageDescription"
  "NSPhotoLibraryAddUsageDescription"
)
for key in "${FORBIDDEN_KEYS[@]}"; do
  if "$PB" -c "Print :$key" "$PLIST" >/dev/null 2>&1; then
    echo "FAIL Unexpected permission key present: $key" >&2
    MISSING=1
  else
    echo "OK   absent $key"
  fi
done

if [[ "$MISSING" -ne 0 ]]; then
  echo "ERROR: Built Info.plist verification failed." >&2
  exit 1
fi
echo "=== Built Info.plist verification passed ==="
