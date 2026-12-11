#!/bin/bash
# Real Android check on the emulator (run by .github/workflows/courier-android-test.yml).
set -u
PKG=com.oceanrise3pl.courier
OUT=$GITHUB_WORKSPACE/android-test-out; mkdir -p $OUT; LOG=$OUT/log.jsonl; : > $LOG
python3 $GITHUB_WORKSPACE/android-app/test/logserver.py 8080 $GITHUB_WORKSPACE $LOG & SRV=$!
mark() { curl -s "http://127.0.0.1:8080/mark?p=$1" >/dev/null; echo "== $1"; }
lat=21.5400; lon=39.1700
move() { lat=$(python3 -c "print(round($lat+0.0004,6))"); lon=$(python3 -c "print(round($lon+0.0003,6))"); adb emu geo fix $lon $lat >/dev/null; }

# ---------- part 1: test build (harness page, same native code) ----------
adb install -r -g $GITHUB_WORKSPACE/test-app.apk
for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS CAMERA; do adb shell pm grant $PKG android.permission.$p 2>/dev/null; done
adb shell dumpsys deviceidle whitelist +$PKG
adb shell settings put secure location_mode 3
adb emu geo fix $lon $lat
adb shell am start -W -n $PKG/.MainActivity
mark foreground
for i in $(seq 1 8); do sleep 5; move; done
adb exec-out screencap -p > $OUT/1-foreground.png
adb shell input keyevent KEYCODE_HOME
mark background
for i in $(seq 1 18); do sleep 10; move; done
adb shell dumpsys activity services $PKG > $OUT/services.txt
adb shell dumpsys notification --noredact > $OUT/notifications.txt
adb exec-out screencap -p > $OUT/2-home.png
adb shell input keyevent KEYCODE_SLEEP
mark screen_off
for i in $(seq 1 18); do sleep 10; move; done
adb shell input keyevent KEYCODE_WAKEUP
mark end
adb logcat -d > $OUT/logcat-test.txt
echo "----- diagnostics (test build)"
grep -iE "BackgroundGeolocation|ForegroundService|startForeground|FATAL|AndroidRuntime|Capacitor/Console|Capacitor/Plugin|E Capacitor|location" $OUT/logcat-test.txt | grep -v "GnssLocationProvider\|LocationManagerService: request" | tail -60
grep -iE "ServiceRecord|isForeground|foregroundServiceType|BackgroundGeolocation" $OUT/services.txt | head -20
echo "beats: $(grep -c '"beat"' $LOG)  fixes: $(grep -c '"fix"' $LOG)"
grep '"beat"\|"mark"' $LOG | head -40
echo "----- end diagnostics"
adb uninstall $PKG

# ---------- part 2: the signed release, as couriers get it (live app) ----------
adb install -r $GITHUB_WORKSPACE/release-app.apk && echo "release installed" > $OUT/release.txt
adb shell am start -W -n $PKG/.MainActivity
sleep 30
for i in 1 2 3; do adb shell uiautomator dump /sdcard/ui.xml >/dev/null; adb shell cat /sdcard/ui.xml > $OUT/release-ui.xml; grep -q "تسجيل الدخول\|Sign in" $OUT/release-ui.xml && break; sleep 10; done
echo "----- release UI text:"; grep -o 'text="[^"]\+"' $OUT/release-ui.xml | head -20
adb shell dumpsys activity top | grep -iE "ACTIVITY|WebView" | head -5
adb exec-out screencap -p > $OUT/3-release.png
adb shell dumpsys package $PKG | grep -E "versionName|versionCode" >> $OUT/release.txt
adb logcat -d -t 300 > $OUT/logcat-release.txt
kill $SRV
python3 $GITHUB_WORKSPACE/android-app/test/analyze.py $OUT
