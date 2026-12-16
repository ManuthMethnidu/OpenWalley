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

- Tap the floating **+** on Home or Records to start a new entry or reuse a saved template. You can review the amount and account before saving.
- Use the record keypad to enter an amount, choose an account and category, and save. Add a note or receipt when you need more detail.
- Search records by title, category, or account. Home shows account balances, spending charts, and customizable quick links.
- Tap the lock in the top bar to mask balances as `****`. Choose **Menu → Settings → Appearance** to switch to dark mode.
- In **Menu → Settings → Security**, set a 6–12 digit PIN. On supported browsers, enable device unlock to use WebAuthn. Your operating system chooses the verification method. Use HTTPS or localhost.
- Screen lock hides the app on a fresh open, reload or return after a minute in the background. It is a privacy screen. Anyone with access to browser storage can still read the ledger or remove the lock. Keep a backup before clearing site data.
- In **Statistics**, choose a tab and filters, then **Share statistics**. Review the summary before sharing or copying it. Hidden amounts disable sharing. Account names, individual records, notes and attachments stay out of the summary.
- **Menu → Imports** previews CSV or JSON and appends records on confirmation. Reimporting a file creates duplicates. Use the ledger currency and choose a date for undated records.
- **Statistics → Spending** and **Reports** compare this month to the same elapsed days last month. Use **Share statistics → Create image** to download a PNG or share it on supported devices.
- **Budgets** tracks weekly, monthly and yearly spending. Home and Notifications show 80% warnings, projections based on your daily average, and reached or exceeded limits.
- Under **Planned payments**, turn on **Notify me** for in-app reminders up to seven days ahead. Recurrent payments support daily, weekly and monthly intervals. For alerts when the app is closed, choose **Add to calendar** and import the downloaded file. Calendar events use 9 am local time. They omit amounts and names and must be changed or removed separately in the calendar.

## Backup and recovery

Use **Settings → Backup and recovery** over HTTPS or localhost. Create a password of at least 12 characters and save it separately. Open the downloaded file in **Preview recovery** to check it. Recovery is also available from **Start now** on a new device. Sign out of sync and save your current ledger before confirming replacement. Restoring replaces local records, profile, preferences, plans, investments and linked receipts. It does not restore device credentials or sign-in sessions. Backups are limited to 64 MB. A lost backup password cannot be reset.

## Browser checks

Start `npm run dev` on port 8080. In a second terminal, run `npx playwright install chromium` once, then `npm run test:web`. The checks use a disposable browser profile, synthetic transactions and a virtual WebAuthn authenticator. The native share sheet is simulated. Catalog checks cover rendering, stylesheet loading, and overflow at three widths. Run `npm run test:updates` to exercise three releases from one test origin, including a draft in progress and offline reopening.

## Build and deploy

The web interface lives in `design/`. With Node.js 22 or newer, run `npm ci` to install the development tools. After changing the balance component or search code, run `npm run build:ledger`. After changing chart geometry, run `npm run build:charts`.

The web build assigns a content-based release ID to the offline shell and local script and stylesheet URLs. On a new release, an idle Home screen refreshes automatically. Other screens offer a reload button so users can save their work first. The worker checks on navigation, on returning to the app after a minute, and every 15 minutes while visible. Users upgrading from a version without these checks may need to reopen the app once. Clearing site data erases local records.

For Vercel, import the **repository root** and select the **Other** framework preset. The checked-in configuration runs `node scripts/build-vercel.mjs`. Leave the output directory override unset. For an Android build, follow the [APK build instructions](android/BUILD.md).

On macOS with Xcode 26 or later, run `npm run sync:ios` and `npx cap open ios`. Select your development team in Xcode to run on a connected iPhone. Maintainers can generate an unsigned device IPA from the [Build iOS preview workflow](https://github.com/ManuthMethnidu/OpenWalley/actions/workflows/ios-preview.yml).

## Optional hosted sync

Self-hosters can connect the PWA to the Python trial service for manual device-to-device ledger sync. Hosted registration is first-come, first-served with a ceiling of 5,000 accounts. Local-only ledgers can still be created when registration is full. The service supports SQLite or Neon PostgreSQL. [Service setup and deployment](server/README.md) · [Security notes](SECURITY.md)

For the visual components, typography, and motion guidelines, see the [design system](DESIGN_SYSTEM.md).

## Feedback and security

[Report a bug](https://github.com/ManuthMethnidu/OpenWalley/issues/new?template=bug.yml) · [Request a feature](https://github.com/ManuthMethnidu/OpenWalley/issues/new?template=feature.yml) · [Report a vulnerability privately](SECURITY.md)

## License

OpenWalley is licensed under the [GNU Affero General Public License, version 3](LICENSE) (`AGPL-3.0-only`). Bundled third-party components retain their respective licenses.
