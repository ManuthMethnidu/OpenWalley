# OpenWalley Android preview

The APK bundles the web app in `design/` using Capacitor. Its ledger starts empty and is stored in the app on the phone. Sign in to sync with the hosted ledger while connected.

Install Node.js 22 or newer, JDK 21 and Android SDK Platform 36. Set `JAVA_HOME` and `ANDROID_HOME` to those installations. From the repository root run:

```sh
npm ci
npm run sync:android
cd android
./gradlew assembleDebug
```

The debug APK is in `android/app/build/outputs/apk/debug/`. After editing the web app, repeat the sync and Gradle steps. Public previews use `assembleRelease` and Android Build Tools' `apksigner` with the project's private preview key.
