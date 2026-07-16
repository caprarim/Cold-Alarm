# Cold Alarm

An Android alarm clock that refuses to shut up until you're actually out of bed.

**Download:** https://cold-alarm.vercel.app

## What it does

Samsung Clock–style alarm app (React Native + Expo) with wake-up missions:

- **Math mission** — solve hard two-digit-multiplication problems before the alarm stops.
- **Bed photo mission** — register a reference photo of your made bed; each morning the
  alarm only stops when a fresh camera photo matches it (on-device perceptual
  hash + histogram comparison, with a darkness check so covering the lens doesn't work).
- **Push-up mission** — the front camera counts real push-ups using Google ML Kit
  pose detection (33 body landmarks, fully on-device) with an elbow-angle state machine.
- **Strict mode** — alarm volume is locked (re-asserted every second), snooze is
  disabled, and there is no dismiss button anywhere: only the mission stops it.
- Repeat days, alarm names, 4 sounds with preview, volume levels, vibration,
  gradual volume, snooze interval/limit — plus World clock, Stopwatch, and a Timer
  that rings through the native alarm pipeline even if the app is killed.

## Why the alarm is hard to defeat

- `AlarmManager.setAlarmClock()` exact alarms — fire in Doze, no special permission.
- Ringing happens in a **foreground service**: swiping the app away doesn't stop it.
- Full-screen notification wakes the screen over the lock screen.
- `BOOT_COMPLETED` / `MY_PACKAGE_REPLACED` receivers re-arm every alarm.
- Volume keys can't help you in strict mode; the service resets stream volume every second.

## Repo layout

| Path | What |
|---|---|
| `mobile/` | Expo app (SDK 55, RN 0.83, new architecture) |
| `mobile/modules/cold-alarm-native/` | Local Kotlin expo-module: alarm scheduler, ring service, CameraX + ML Kit pose camera view, photo matcher |
| `mobile/android/` | Committed native project (carries the MainActivity lock-screen patch) |
| `website/` | Static Vercel site serving the APK |

## Building the APK

```powershell
cd mobile
npm install
cd android
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
.\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64 --no-configuration-cache
# → app/build/outputs/apk/release/app-release.apk
```

The release build embeds the JS bundle automatically and is signed with the
debug keystore (sideload-ready, not Play-ready).

## Deploying the website

```powershell
cd website
vercel --prod
```

`vercel.json` sets the APK's content type and `Content-Disposition: attachment`.
