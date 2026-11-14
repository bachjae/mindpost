# Linkly for Android

A Capacitor shell that opens the Linkly web app full screen (`server.url` in `capacitor.config.json`,
the production site). The app updates whenever the website does; only native changes (icon, permissions)
need a new APK. With no connection it shows `www/offline.html`.

Permissions: microphone (dictation, talking to the tutor) and camera (photos of notes), plus the scroll guard below.

## Scroll guard (native)

When the student opens one of the apps they picked in Settings (TikTok, YouTube, Instagram…) and reviews are waiting,
Linkly comes up first with `/nudge`. The web app talks to it through the `ScrollGuard` Capacitor plugin
(`GuardPlugin.java`; web side `app/src/lib/guard-native.ts`).

- `ScrollGuardService` is a foreground service (type `specialUse`) that asks `UsageStatsManager` which app is in front,
  every 1.5 s while the screen is on (it sleeps while the screen is off). After a nudge it leaves that app alone for
  20 minutes, and it never interrupts when nothing is due (the web app sends due dates with `configure`).
- The student grants **Usage access** (`PACKAGE_USAGE_STATS`) in Android settings; Settings in the app links there.
- With **Display over other apps** (`SYSTEM_ALERT_WINDOW`, optional) the nudge page opens by itself; without it the
  student gets a heads-up notification (`POST_NOTIFICATIONS`) to tap.
- `BootReceiver` turns it back on after a restart. Typed app names are matched to installed apps by their label
  (a `<queries>` launcher filter, no `QUERY_ALL_PACKAGES`).
- Google Play: usage access, overlay and the `specialUse` service each need a declaration in the Play Console
  (digital wellbeing / the student's own study reminders). Sideloaded APKs need nothing extra.

The service only depends on the device, so it works offline; the nudge page itself loads from the site.

## Build a signed APK

Needs Node 20+, JDK 21 and the Android SDK (platform 36, build-tools).

```bash
cd linkly/mobile
npm install
npx cap sync android
# keystore.properties (never committed) points at your release key:
#   storeFile=/path/to/linkly-release.jks
#   storePassword=...
#   keyAlias=linkly
#   keyPassword=...
cp keystore.properties android/keystore.properties
cd android && ./gradlew assembleRelease
# -> android/app/build/outputs/apk/release/app-release.apk
```

Keep the release key safe: Android only installs updates signed with the same key.
If Maven Central rate-limits the build, run Gradle with an init script that adds
`https://maven-central.storage-download.googleapis.com/maven2/` as a repository.
