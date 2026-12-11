"""Run after `npx cap add android`: our Java files, icons, permissions, notification texts, version number."""
import os, re, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.join(HERE, '..'); AND = os.path.join(APP, 'android', 'app', 'src', 'main')
run = int(os.environ.get('BUILD_NUMBER', '1'))

# Java: MainActivity (registers our plugin) + OrDevicePlugin
jdir = os.path.join(AND, 'java', 'com', 'oceanrise3pl', 'courier'); os.makedirs(jdir, exist_ok=True)
for f in os.listdir(os.path.join(APP, 'native', 'java')): shutil.copy(os.path.join(APP, 'native', 'java', f), jdir)

# icons: plain PNG launcher icons (drop the default adaptive icon) + the white pin for the tracking notification
res = os.path.join(AND, 'res')
shutil.rmtree(os.path.join(res, 'mipmap-anydpi-v26'), ignore_errors=True)
for root, _, files in os.walk(os.path.join(APP, 'native', 'res')):
    rel = os.path.relpath(root, os.path.join(APP, 'native', 'res')); os.makedirs(os.path.join(res, rel), exist_ok=True)
    for f in files: shutil.copy(os.path.join(root, f), os.path.join(res, rel, f))

# permissions
man = os.path.join(AND, 'AndroidManifest.xml'); m = open(man, encoding='utf-8').read()
perms = ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_LOCATION', 'POST_NOTIFICATIONS',
         'CAMERA', 'WAKE_LOCK', 'REQUEST_IGNORE_BATTERY_OPTIMIZATIONS']
add = ''.join(f'    <uses-permission android:name="android.permission.{p}" />\n' for p in perms if f'android.permission.{p}"' not in m)
add += '    <uses-feature android:name="android.hardware.location.gps" android:required="false" />\n    <uses-feature android:name="android.hardware.camera" android:required="false" />\n'
m = m.replace('</manifest>', add + '</manifest>')
open(man, 'w', encoding='utf-8').write(m)

# texts of the tracking notification
sx = os.path.join(res, 'values', 'strings.xml'); s = open(sx, encoding='utf-8').read()
extra = '''    <string name="capacitor_background_geolocation_notification_channel_name">تتبع المناوبة · Shift tracking</string>
    <string name="capacitor_background_geolocation_notification_icon">drawable/ic_tracking</string>
    <string name="capacitor_background_geolocation_notification_color">#22D3EE</string>
'''
if 'capacitor_background_geolocation_notification_icon' not in s: s = s.replace('</resources>', extra + '</resources>')
open(sx, 'w', encoding='utf-8').write(s)

# version: every build installs over the last one
bg = os.path.join(APP, 'android', 'app', 'build.gradle'); g = open(bg, encoding='utf-8').read()
g = re.sub(r'versionCode \d+', f'versionCode {run}', g); g = re.sub(r'versionName "[^"]*"', f'versionName "1.0.{run}"', g)
open(bg, 'w', encoding='utf-8').write(g)
print('patched: build', run)
