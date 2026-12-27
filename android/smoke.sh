mkdir -p /tmp/smoke; A="adb shell"
adb install /tmp/t.apk
$A 'echo "chrome --disable-fre --no-default-browser-check --no-first-run" > /data/local/tmp/chrome-command-line'
$A am set-debug-app --persistent com.android.chrome
adb logcat -c
$A am start -W -n com.deerti.app/.LauncherActivity
sleep 2; adb exec-out screencap -p > /tmp/smoke/1.png
sleep 20; adb exec-out screencap -p > /tmp/smoke/2.png
$A dumpsys activity activities | grep -E "ResumedActivity|topResumed" > /tmp/smoke/top.txt
adb logcat -d -s AndroidRuntime:E TWALauncherActivity:V TwaLauncher:V > /tmp/smoke/crash.txt
$A dumpsys package com.android.chrome | grep versionName >> /tmp/smoke/top.txt
$A am force-stop com.deerti.app; $A am start -W -n com.deerti.app/.LauncherActivity; sleep 8; adb exec-out screencap -p > /tmp/smoke/3.png
adb logcat -d -s AndroidRuntime:E > /tmp/smoke/crash2.txt
true
