# Linkly for Android

A Capacitor shell that opens the Linkly web app full screen (`server.url` in `capacitor.config.json`,
the production site). The app updates whenever the website does; only native changes (icon, permissions)
need a new APK. With no connection it shows `www/offline.html`.

Permissions: microphone (dictation, talking to the tutor) and camera (photos of notes).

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
