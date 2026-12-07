<a href="https://openwalley.mteck.tech">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="design/brand/lockup-reverse.svg">
    <img src="design/brand/lockup.svg" alt="OpenWalley" width="280">
  </picture>
</a>

# Local-first personal finance

OpenWalley is a local-first personal finance app for the web, Android, and iOS. Start with a cash balance or import existing records from CSV, then track income, expenses, and transfers in your chosen ledger currency. You can use the ledger offline without creating an account. Bank accounts are optional, and receipt photos stay on the device where you add them.

**[Open the web app](https://openwalley.mteck.tech)** · **[Download Android Preview 8](https://github.com/ManuthMethnidu/OpenWalley/releases/download/android-v0.2.0-preview.8/OpenWalley-0.2.0-preview.8.apk)** · [Release notes and SHA-256 checksum](https://github.com/ManuthMethnidu/OpenWalley/releases/tag/android-v0.2.0-preview.8)

**[Download the unsigned iOS preview](https://github.com/ManuthMethnidu/OpenWalley/releases/tag/ios-preview.2)**. Sign the IPA with your Apple development identity and a provisioning profile for your device before installing it. Both mobile previews bundle the interface with Capacitor and store the ledger on the device with optional Neon account sync.

## Run the web app locally

From the repository root, start the development server with Python 3. The bundled web assets are checked in, so you can try the app immediately.

```sh
python3 scripts/dev.py
```

Open [localhost:8080](http://localhost:8080). To try it on a phone, connect both devices to the same trusted Wi-Fi network and restart the server with:

```sh
python3 scripts/dev.py --bind 0.0.0.0
```

On the phone, open `http://<computer-LAN-IP>:8080`. To install the PWA or use offline caching on the phone, serve it over HTTPS.

## Using the ledger

- Use the record keypad to enter an amount, choose an account and category, and save. Add a note or receipt when you need more detail.
- Search records by title, category, or account. Home shows account balances, spending charts, and customizable quick links.
- Tap the lock in the top bar to mask balances as `****`. Choose **Menu → Settings → Appearance** to switch to dark mode.

## Build and deploy

The web interface lives in `design/`. With Node.js 22 or newer, run `npm ci` to install the development tools. After changing the balance component or search code, run `npm run build:ledger`. After changing chart geometry, run `npm run build:charts`.

For Vercel, import the **repository root** and select the **Other** framework preset. The checked-in configuration runs `node scripts/build-vercel.mjs`. Leave the output directory override unset. For an Android build, follow the [APK build instructions](android/BUILD.md).

On macOS with Xcode 26 or later, run `npm run sync:ios` and `npx cap open ios`. Select your development team in Xcode to run on a connected iPhone. Maintainers can generate an unsigned device IPA from the [Build iOS preview workflow](https://github.com/ManuthMethnidu/OpenWalley/actions/workflows/ios-preview.yml).

## Optional hosted sync

Self-hosters can connect the PWA to the Python trial service for manual device-to-device ledger sync. Hosted registration is first-come, first-served with a ceiling of 10,000 accounts. Local-only ledgers can still be created when registration is full. The service supports SQLite or Neon PostgreSQL. [Service setup and deployment](server/README.md) · [Security notes](SECURITY.md)

For the visual components, typography, and motion guidelines, see the [design system](DESIGN_SYSTEM.md).

## Feedback and security

[Report a bug](https://github.com/ManuthMethnidu/OpenWalley/issues/new?template=bug.yml) · [Request a feature](https://github.com/ManuthMethnidu/OpenWalley/issues/new?template=feature.yml) · [Report a vulnerability privately](SECURITY.md)

## License

OpenWalley is licensed under the [GNU Affero General Public License, version 3](LICENSE) (`AGPL-3.0-only`). Bundled third-party components retain their respective licenses.
