#!/bin/bash
# Builds Sixteens.apk with the Android SDK tools alone. Usage: SDK=/path/to/sdk KEY=/path/to/key.jks PASS=... build.sh out.apk
set -e; OUT=$(realpath -m "$1"); KEY=$(realpath "$KEY"); cd "$(dirname "$0")"; T=$(mktemp -d); B=$SDK/build-tools/35.0.0; J=$SDK/platforms/android-35/android.jar
mkdir -p $T/assets $T/classes; cp -r ../../public/beats $T/assets/studio
$B/aapt2 compile --dir res -o $T/res.zip
$B/aapt2 link -o $T/a.apk -I $J --manifest AndroidManifest.xml -A $T/assets $T/res.zip
javac -nowarn --release 17 -cp $J -d $T/classes $(find java -name '*.java')
$B/d8 --min-api 29 --lib $J --output $T $(find $T/classes -name '*.class'); (cd $T; zip -q a.apk classes.dex)
$B/zipalign -f 4 $T/a.apk $T/b.apk; $B/apksigner sign --ks "$KEY" --ks-pass env:PASS --out "$OUT" $T/b.apk; rm -rf $T
