# OpenWalley for Android

The preview is a native Rust app built with egui, winit's Android NativeActivity backend, and bundled SQLite. It stores an opening cash balance, income, and expenses in the app's private files directory. It shows the latest 30 entries. The preview uses a separate Android application ID and ledger from the web app.

## Build an arm64 APK

Install JDK 17 or later, Android SDK Platform 35, Build Tools 36.0.0, platform-tools, and Android NDK 29.0.14206865. Set the paths for your SDK installation.

```sh
export ANDROID_HOME="$HOME/Android/Sdk"
export ANDROID_NDK_ROOT="$ANDROID_HOME/ndk/29.0.14206865"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/build-tools/36.0.0:$PATH"
rustup target add aarch64-linux-android
cargo install --git https://github.com/parasyte/cargo-apk.git --rev 282639508eeed7d73f2e1eaeea042da2716436d5 cargo-apk
cd android-native
cargo apk build --lib
```

For a signed release build, set `CARGO_APK_RELEASE_KEYSTORE` to a private keystore path and supply `CARGO_APK_RELEASE_KEYSTORE_PASSWORD` from your local secret store. Run `cargo apk build --lib --release`. Keep the same signing key for updates to an installed preview.

The APK is under `target/release/apk/` for a release build. Inspect it with `apksigner verify --verbose --print-certs path/to/app.apk`, then install with `adb install -r path/to/app.apk`. Opening the APK directly on an arm64 Android 7.0 or newer phone also starts the Android package installer.
