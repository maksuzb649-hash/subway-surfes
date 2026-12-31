#!/usr/bin/env bash
# TOSHKENT RUNNER — Android Release APK (Gradle'siz): aapt + javac + dx + zipalign + apksigner.
#
# Kerakli dasturlar (Ubuntu/Debian):
#   sudo apt-get install default-jdk-headless aapt dalvik-exchange zipalign apksigner android-sdk-platform-23
# Imzo kaliti: KEYSTORE (standart ~/.toshkent-runner/release.jks) va parol KEYPASS (yoki ~/.toshkent-runner/keypass.txt).
# Kalit yo'q bo'lsa, yangisi yaratiladi. Kalitni yo'qotmang: ilovani yangilash uchun bir xil kalit kerak.
#
#   bash android/build.sh        → RELEASE/ToshkentRunner-<versiya>.apk
set -euo pipefail
cd "$(dirname "$0")"
ROOT=$(cd .. && pwd); OUT=$PWD/build; REL=$ROOT/RELEASE
ANDROID_JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
KEYDIR=${KEYDIR:-$HOME/.toshkent-runner}; KEYSTORE=${KEYSTORE:-$KEYDIR/release.jks}
for t in aapt javac java dalvik-exchange zipalign apksigner keytool; do command -v $t >/dev/null || { echo "Topilmadi: $t (yuqoridagi paketlarni o'rnating)"; exit 1; }; done
[ -f "$ANDROID_JAR" ] || { echo "Topilmadi: $ANDROID_JAR (android-sdk-platform-23)"; exit 1; }

VERSION=$(sed -n "s/^export const VERSION = '\([0-9.]*\)'.*/\1/p" "$ROOT/js/config.js")
CODE=$(echo "$VERSION" | awk -F. '{ printf "%d", $1 * 100 + $2 * 10 + $3 }')
echo "== Toshkent Runner $VERSION (versionCode $CODE)"
rm -rf "$OUT"; mkdir -p "$OUT/assets/www" "$OUT/classes" "$OUT/gen" "$OUT/test" "$REL"

# 1) O'yin fayllari (sinov va ishlab chiqish fayllarisiz)
cp "$ROOT/index.html" "$ROOT/manifest.webmanifest" "$OUT/assets/www/"
cp -r "$ROOT/css" "$ROOT/js" "$ROOT/vendor" "$ROOT/assets" "$OUT/assets/www/"
find "$OUT/assets/www" -name '.*' -prune -exec rm -rf {} +
echo "   o'yin fayllari: $(du -sh "$OUT/assets/www" | cut -f1)"

# 2) Fayl manzillari sinovi (oddiy JVM'da)
javac -nowarn -d "$OUT/test" src/uz/toshkentrunner/game/Assets.java test/AssetsTest.java
java -cp "$OUT/test" AssetsTest

# 3) Versiya config.js dan
sed -e "s/android:versionCode=\"[0-9]*\"/android:versionCode=\"$CODE\"/" -e "s/android:versionName=\"[^\"]*\"/android:versionName=\"$VERSION\"/" AndroidManifest.xml > "$OUT/AndroidManifest.xml"

# 4) Resurslar (belgi, nom, mavzu) va R.java
aapt package -f -m -J "$OUT/gen" -M "$OUT/AndroidManifest.xml" -S res -I "$ANDROID_JAR"

# 5) Java → Dalvik (dex)
javac -nowarn -Xlint:-options -source 8 -target 8 -encoding UTF-8 -bootclasspath "$ANDROID_JAR" -classpath "$ANDROID_JAR" -d "$OUT/classes" \
  $(find src -name '*.java') "$OUT/gen/uz/toshkentrunner/game/R.java"
dalvik-exchange --dex --min-sdk-version=24 --output="$OUT/classes.dex" "$OUT/classes"

# 6) APK: manifest, resurslar, o'yin fayllari, kod
aapt package -f -M "$OUT/AndroidManifest.xml" -S res -I "$ANDROID_JAR" -A "$OUT/assets" -F "$OUT/app-unsigned.apk"
(cd "$OUT" && aapt add app-unsigned.apk classes.dex > /dev/null)

# 7) Tekislash va imzolash (v1 + v2 + v3)
zipalign -f -p 4 "$OUT/app-unsigned.apk" "$OUT/app-aligned.apk"
if [ ! -f "$KEYSTORE" ]; then
  mkdir -p "$KEYDIR"; chmod 700 "$KEYDIR"
  [ -n "${KEYPASS:-}" ] || KEYPASS=$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 24)
  printf '%s' "$KEYPASS" > "$KEYDIR/keypass.txt"; chmod 600 "$KEYDIR/keypass.txt"
  keytool -genkeypair -noprompt -keystore "$KEYSTORE" -storetype PKCS12 -alias toshkent -keyalg RSA -keysize 3072 -validity 10000 \
    -dname "CN=Toshkent Runner, O=Toshkent Runner, C=UZ" -storepass "$KEYPASS" -keypass "$KEYPASS" 2>/dev/null
  echo "   yangi imzo kaliti: $KEYSTORE"
fi
export KEYPASS=${KEYPASS:-$(cat "$KEYDIR/keypass.txt")}
APK="$REL/ToshkentRunner-$VERSION.apk"
apksigner sign --ks "$KEYSTORE" --ks-key-alias toshkent --ks-pass env:KEYPASS --key-pass env:KEYPASS \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --out "$APK" "$OUT/app-aligned.apk"
rm -f "$APK.idsig"

# 8) Tekshiruv
apksigner verify --verbose "$APK" | grep -E "Verified using|Verifies"
aapt dump badging "$APK" | grep -E "^package|sdkVersion|targetSdk|application-label:|launchable"
echo "   hajmi: $(du -h "$APK" | cut -f1)   SHA-256: $(sha256sum "$APK" | cut -d' ' -f1)"
echo "== tayyor: $APK"
