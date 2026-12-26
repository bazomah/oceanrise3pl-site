#!/bin/bash
# Real Android check on the emulator (run by .github/workflows/courier-android-test.yml).
set -u
PKG=com.oceanrise3pl.courier
OUT=$GITHUB_WORKSPACE/android-test-out; mkdir -p $OUT; LOG=$OUT/log.jsonl; : > $LOG; rm -f $LOG.ended
python3 $GITHUB_WORKSPACE/android-app/test/logserver.py 8080 $GITHUB_WORKSPACE $LOG & SRV=$!
for i in $(seq 1 15); do curl -sf http://127.0.0.1:8080/android-app/test/harness.html >/dev/null && break; sleep 1; done
mark() { curl -s "http://127.0.0.1:8080/mark?p=$1" >/dev/null; echo "== $1 $(date +%T)"; }
lat=21.5400; lon=39.1700
move() { lat=$(python3 -c "print(round($lat+0.0004,6))"); lon=$(python3 -c "print(round($lon+0.0003,6))"); adb emu geo fix $lon $lat >/dev/null; }
stay() { adb emu geo fix $lon $lat >/dev/null; }

# ---------- part 1: test build (harness page, same native code) ----------
adb install -r -g $GITHUB_WORKSPACE/test-app.apk
for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS CAMERA; do adb shell pm grant $PKG android.permission.$p 2>/dev/null; done
adb shell dumpsys deviceidle whitelist +$PKG
adb shell settings put secure location_mode 3
adb emu geo fix $lon $lat
adb shell am start -W -n $PKG/.MainActivity
# Wait for WebView cold boot to reach 10.0.2.2:8080; retry launch once if emulator networking wasn't ready yet
for i in $(seq 1 10); do grep -q '"boot"' $LOG && break; sleep 2; done
if ! grep -q '"boot"' $LOG; then
  echo "Retrying test-app launch after emulator cold boot..."
  adb shell am force-stop $PKG
  sleep 3
  adb shell am start -W -n $PKG/.MainActivity
  for i in $(seq 1 10); do grep -q '"boot"' $LOG && break; sleep 2; done
fi
mark foreground
for i in $(seq 1 9); do sleep 10; move; done
adb shell dumpsys notification --noredact > $OUT/notifications-fg.txt
adb exec-out screencap -p > $OUT/1-foreground.png
adb shell input keyevent KEYCODE_HOME
mark background
for i in $(seq 1 18); do sleep 10; move; done
adb shell dumpsys activity services $PKG > $OUT/services.txt
adb shell dumpsys notification --noredact > $OUT/notifications.txt
adb shell input keyevent KEYCODE_SLEEP
mark screen_off
for i in $(seq 1 18); do sleep 10; move; done
mark still
for i in $(seq 1 12); do sleep 10; stay; done
adb shell input keyevent KEYCODE_WAKEUP
mark end_shift
sleep 90
adb shell dumpsys activity services $PKG > $OUT/services-after.txt
adb shell dumpsys notification --noredact > $OUT/notifications-after.txt
mark end
PID=$(adb shell pidof $PKG | tr -d '\r')
adb logcat -d > $OUT/logcat-test.txt
echo "----- diagnostics (test build) pid=$PID"
grep -E "TrackService|ForegroundService|FATAL|AndroidRuntime" $OUT/logcat-test.txt | grep -iE "oceanrise|TrackService|FATAL" | tail -30
echo "--- process deaths / crashes:"
grep -nE "has died|Fatal signal|lowmemorykiller|Killing [0-9]+:com.oceanrise|ANR in com.oceanrise|crashed service|DEBUG   :|backtrace|Abort message|chromium.*(crash|Renderer)" $OUT/logcat-test.txt | head -30
L=$(grep -n "crashed service com.oceanrise3pl" $OUT/logcat-test.txt | head -1 | cut -d: -f1)
if [ -n "$L" ]; then echo "--- 40 lines before the first crash:"; sed -n "$((L-40)),$((L+2))p" $OUT/logcat-test.txt | cut -c1-230; fi
grep -iE "ServiceRecord|isForeground|foregroundServiceType" $OUT/services.txt | head -10
echo "--- the test app's own messages (page console, WebView):"
grep -E " $PID " $OUT/logcat-test.txt | grep -iE "Console|chromium|Capacitor|cr_|WebView|TrackService" | tail -40 | cut -c1-250
echo "pings: $(grep -c '"ping"' $LOG)  beats: $(grep -c '"beat"' $LOG)"
grep '"mark"\|"beat"' $LOG | cut -c1-220
echo "----- end diagnostics"
adb uninstall $PKG

# ---------- part 2: the signed release, as couriers get it (live app) ----------
adb install -r $GITHUB_WORKSPACE/release-app.apk && echo "release installed" > $OUT/release.txt
adb logcat -c
adb shell am start -W -n $PKG/.MainActivity
sleep 30
for i in 1 2 3; do adb shell uiautomator dump /sdcard/ui.xml >/dev/null; adb shell cat /sdcard/ui.xml > $OUT/release-ui.xml; grep -q "تسجيل الدخول\|Sign in" $OUT/release-ui.xml && break; sleep 10; done
echo "----- release UI text:"; grep -o 'text="[^"]\+"' $OUT/release-ui.xml | head -12
adb exec-out screencap -p > $OUT/3-release.png
adb shell dumpsys package $PKG | grep -E "versionName|versionCode" >> $OUT/release.txt
adb logcat -d > $OUT/logcat-release.txt
adb uninstall $PKG

# ---------- part 3: the app on the LIVE courier pages, inspected through WebView devtools ----------
adb install -r -g $GITHUB_WORKSPACE/live-app.apk
adb shell dumpsys deviceidle whitelist +$PKG
adb emu geo fix $lon $lat
adb shell am start -W -n $PKG/.MainActivity
sleep 20
PID=$(adb shell pidof $PKG | tr -d '\r')
adb forward tcp:9222 localabstract:webview_devtools_remote_$PID
for i in $(seq 1 20); do sleep 5; stay; done &
python3 $GITHUB_WORKSPACE/android-app/test/live_check.py $OUT || echo "live check failed to run"
adb shell dumpsys activity services $PKG > $OUT/services-live.txt
adb logcat -d > $OUT/logcat-live.txt
echo "----- short link:"
curl -sL https://oceanrise3pl.com/android/ | grep -o 'releases/download/courier-android/oceanrise-courier.apk' | head -1 > $OUT/shortlink.txt; cat $OUT/shortlink.txt
curl -sIL https://github.com/bazomah/oceanrise3pl-site/releases/download/courier-android/oceanrise-courier.apk | grep -iE "^HTTP|content-length" | tail -2 | tee $OUT/apk-head.txt
kill $SRV
python3 $GITHUB_WORKSPACE/android-app/test/analyze.py $OUT
