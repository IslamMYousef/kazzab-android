#!/usr/bin/env bash
# بناء APK موقّع (+ AAB للمتجر لو bundletool موجود) من غير Gradle:
# aapt2 → javac → d8 → zipalign → apksigner
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
OUT="$ROOT/build"
VERSION_NAME="${VERSION_NAME:-1.0.0}"
VERSION_CODE="${VERSION_CODE:-1}"
MIN_SDK="${MIN_SDK:-21}"
TARGET_SDK="${TARGET_SDK:-35}"

: "${ANDROID_HOME:=/workspace/toolchain}"
BT="$(ls -d "$ANDROID_HOME"/build-tools/* 2>/dev/null | sort -V | tail -1)"
PLATFORM="$(ls -d "$ANDROID_HOME"/platforms/android-* 2>/dev/null | sort -V | tail -1)"
[ -n "$BT" ] && [ -x "$BT/aapt2" ] || { echo "!! مفيش build-tools في $ANDROID_HOME"; exit 1; }
[ -n "$PLATFORM" ] && [ -f "$PLATFORM/android.jar" ] || { echo "!! مفيش platform android.jar"; exit 1; }
if [ -n "${JAVA_HOME:-}" ]; then JAVA="$JAVA_HOME/bin/java"; JAVAC="$JAVA_HOME/bin/javac"; else JAVA=java; JAVAC=javac; fi
echo "== toolchain: $BT | $PLATFORM | $("$JAVAC" -version 2>&1)"

rm -rf "$OUT"
mkdir -p "$OUT/assets" "$OUT/classes" "$OUT/dex"

# ---------- 1) الأصول + الأيقونات + الثيم ----------
python3 "$ROOT/prepare.py" "$OUT"

# ---------- 2) الموارد ----------
"$BT/aapt2" compile --dir "$OUT/res" -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" \
  -I "$PLATFORM/android.jar" \
  --manifest "$ROOT/AndroidManifest.xml" \
  -R "$OUT/res.zip" \
  -A "$OUT/assets" \
  --min-sdk-version "$MIN_SDK" --target-sdk-version "$TARGET_SDK" \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  --auto-add-overlay

# ---------- 3) الكود ----------
"$JAVAC" -source 8 -target 8 -nowarn -encoding UTF-8 \
  -bootclasspath "$PLATFORM/android.jar" -classpath "$PLATFORM/android.jar" \
  -d "$OUT/classes" $(find "$ROOT" -maxdepth 1 -name '*.java')
"$BT/d8" --lib "$PLATFORM/android.jar" --min-api "$MIN_SDK" --output "$OUT/dex" \
  $(find "$OUT/classes" -name '*.class')

# ---------- 4) حشو dex جوه الـAPK ----------
python3 - "$OUT/base.apk" "$OUT/dex/classes.dex" <<'PY'
import shutil, sys, zipfile
apk, dex = sys.argv[1], sys.argv[2]
tmp = apk + ".tmp"
with zipfile.ZipFile(apk) as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
    for it in zin.infolist():
        if it.filename == "classes.dex":
            continue
        zout.writestr(it, zin.read(it.filename))
    zout.write(dex, "classes.dex")
shutil.move(tmp, apk)
print("dex added:", apk)
PY

# ---------- 5) التوقيع ----------
if [ -z "${KZ_SIGNING_JSON:-}" ] && [ -f "$ROOT/signing.json" ]; then
  KZ_SIGNING_JSON="$(cat "$ROOT/signing.json")"
  export KZ_SIGNING_JSON
fi
if [ -n "${KZ_SIGNING_JSON:-}" ]; then
  KS_PATH="$OUT/keystore.jks"
  export KS_PATH
  python3 - <<'PY' > "$OUT/signing.env"
import base64, json, os
j = json.loads(os.environ["KZ_SIGNING_JSON"])
open(os.environ["KS_PATH"], "wb").write(base64.b64decode(j["b64"]))
print("KZ_ALIAS=%s" % j.get("alias", "kazzab"))
print("KZ_STORE_PASS=%s" % j["storePass"])
print("KZ_KEY_PASS=%s" % j.get("keyPass", j["storePass"]))
PY
  set -a; . "$OUT/signing.env"; set +a
fi
KS="${KZ_KEYSTORE:-${KS_PATH:-}}"
[ -f "$KS" ] || { echo "!! مفيش keystore — لازم KZ_SIGNING_JSON"; exit 1; }

"$BT/zipalign" -f -p 4 "$OUT/base.apk" "$OUT/aligned.apk"
"$BT/apksigner" sign --ks "$KS" --ks-key-alias "$KZ_ALIAS" \
  --ks-pass "pass:$KZ_STORE_PASS" --key-pass "pass:$KZ_KEY_PASS" \
  --min-sdk-version "$MIN_SDK" \
  --out "$OUT/kazzab-$VERSION_NAME.apk" "$OUT/aligned.apk"
"$BT/apksigner" verify --print-certs "$OUT/kazzab-$VERSION_NAME.apk"
"$BT/aapt2" dump badging "$OUT/kazzab-$VERSION_NAME.apk" > "$OUT/badging.txt" || true
head -8 "$OUT/badging.txt" || true
echo "== APK:"; ls -la "$OUT/kazzab-$VERSION_NAME.apk"

# ---------- 6) AAB ----------
if [ -n "${BUNDLETOOL_JAR:-}" ] && [ -f "${BUNDLETOOL_JAR:-}" ]; then
  echo "== building AAB"
  "$BT/aapt2" link --proto-format -o "$OUT/base-proto.apk" \
    -I "$PLATFORM/android.jar" \
    --manifest "$ROOT/AndroidManifest.xml" \
    -R "$OUT/res.zip" -A "$OUT/assets" \
    --min-sdk-version "$MIN_SDK" --target-sdk-version "$TARGET_SDK" \
    --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" --auto-add-overlay
  rm -rf "$OUT/module"; mkdir -p "$OUT/module"
  python3 - "$OUT/base-proto.apk" "$OUT/module" <<'PY'
import os, shutil, sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as z:
    z.extractall(sys.argv[2])
root = sys.argv[2]
m = os.path.join(root, "AndroidManifest.xml")
if os.path.exists(m):
    os.makedirs(os.path.join(root, "manifest"), exist_ok=True)
    shutil.move(m, os.path.join(root, "manifest", "AndroidManifest.xml"))
PY
  mkdir -p "$OUT/module/dex" "$OUT/module/assets"
  cp "$OUT/dex/classes.dex" "$OUT/module/dex/classes.dex"
  cp -r "$OUT/assets/." "$OUT/module/assets/"
  python3 - "$OUT/module" "$OUT/base-module.zip" <<'PY'
import os, sys, zipfile
src, out = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for base, _d, files in os.walk(src):
        for f in files:
            p = os.path.join(base, f)
            z.write(p, os.path.relpath(p, src))
PY
  "$JAVA" -jar "$BUNDLETOOL_JAR" build-bundle --modules="$OUT/base-module.zip" \
    --output="$OUT/kazzab-$VERSION_NAME.aab" --overwrite
  "$JAVA" -jar "$BUNDLETOOL_JAR" validate --bundle="$OUT/kazzab-$VERSION_NAME.aab" > /dev/null
  echo "== AAB:"; ls -la "$OUT/kazzab-$VERSION_NAME.aab"
fi

echo "== DONE"
