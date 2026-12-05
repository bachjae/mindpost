# Linkly for Android

The whole Linkly app inside an APK (Capacitor): the pages are a static export of `app/` bundled into the APK,
so it opens instantly and works offline. Notebooks are saved on the phone (guest mode; sign-in and share links
stay on the website). AI features call the live site's API (`NEXT_PUBLIC_API_BASE`, see
`app/scripts/build-mobile.mjs`); offline, the simple built-in AI is used instead.

How pages are served: every notebook uses one prebuilt page (`/nb/_/…`), and `AppWebViewClient` + `AppPaths`
map real addresses like `/nb/Ab3x/study/` onto it. The page reads the id from the address
(`app/src/lib/route-params.ts`). `app/scripts/serve-mobile.mjs` serves the pages the same way for browser tests.

Permissions: microphone (dictation, talking to the tutor) and camera (photos of notes), plus the scroll guard below.

## Releases

Push a tag like `v1.0.0` (or run *Linkly Android release* from the Actions tab): GitHub Actions builds the pages
and the APK and publishes `Linkly-<tag>.apk` as a GitHub release (`.github/workflows/linkly-android-release.yml`).
To sign with your release key, add the repository secrets `ANDROID_KEYSTORE_BASE64` (the .jks, base64),
`ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`. Without them the APK is signed with a
temporary debug key (installs fine, but a later version signed differently needs an uninstall first).
Bump `versionCode`/`versionName` in `android/app/build.gradle` for each release.

## Build a signed APK

Needs Node 20+, JDK 21 and the Android SDK (platform 36, build-tools).

```bash
cd linkly/mobile
(cd ../app && npm install && node scripts/build-mobile.mjs)   # pages -> www/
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
If Maven Central rate-limits the build, add `--init-script maven-mirror.gradle` (a Google mirror of Maven Central).

## Scroll guard (native)

`ScrollGuardService` watches which app comes to the front (Usage access) while the screen is on. When the student
opens one of their distracting apps and reviews are waiting, Mindpost comes up first: straight away with
"Display over other apps", otherwise as a notification. Then it leaves that app alone for 20 minutes.

With **Earn your scroll time** on (Settings), it is a lock instead: the apps open only once the web app says today's
answers are done, and only while minutes are banked. The service counts the time spent in them (`GuardPrefs`,
`earn_spent`) and brings Mindpost back when the bank runs out. The web app sends the gate and the minutes earned
through `configure({ earn })` within a second of a set ending, and reads the time spent back from `status()`.
A hard lock needs "Display over other apps"; without it the student gets a notification every 30 seconds.
