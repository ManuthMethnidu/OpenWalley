<a href="https://openwalley.mteck.tech">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="design/brand/lockup-reverse.svg">
    <img src="design/brand/lockup.svg" alt="OpenWalley" width="280">
  </picture>
</a>

# Local-first personal finance

OpenWalley is an open-source, local-first personal finance app for the web, Android, and iOS. Start with a cash balance or import existing records from CSV, then track income, expenses, and transfers offline without creating an account. Bank accounts are optional, and receipt photos stay on the device where you add them.

**[Open the web app](https://openwalley.mteck.tech)** · **[Download Android APK (`v2.3`)](https://github.com/ManuthMethnidu/OpenWalley/releases/download/v2.3/v2.3.apk)** · **[All releases & checksums](https://github.com/ManuthMethnidu/OpenWalley/releases/tag/v2.3)**

**iOS IPA (unsigned):** Download from the [latest release](https://github.com/ManuthMethnidu/OpenWalley/releases/latest) (latest pre-built IPA: [`v2.0.ipa`](https://github.com/ManuthMethnidu/OpenWalley/releases/download/v2.0/v2.0.ipa) while `v2.3.ipa` finishes building in CI). Sign the IPA with your Apple development identity and a provisioning profile for your device before installing it. Both mobile apps bundle the Next.js static export with Capacitor 8 and store the ledger locally with optional Neon sync.

## What's new in v2 (`v2.0`–`v2.3`)

- **Next.js 16 + Astryx rebuild (`v2.0`)**: Monochrome gallery-light and obsidian-dark Bento dashboard with floating pill navbar, glass Quick Add Dock, 3D/Flat `BudgetDonut`, 112-day `DailySpendingHeatmap`, `MonthlyCashFlow3D`, `SpendingVelocityCard`, `BklitBalanceChart` (Area + radial Gauge), and silk-wave landing page.
- **Offline smart capture & sharing (`v2.0`–`v2.2`)**: On-device receipt OCR (`tesseract.js`) with native rear-camera capture (`capture="environment"` + Android `IMAGE_CAPTURE` query), native Android voice quick-add (`NativeSpeech` via `RecognizerIntent`), bank SMS paste parser, bill splitting with IOU PNG share cards, and pure Canvas 2D graph PNG exports across charts.
- **Planning & analytics (`v2.0`)**: Safe-to-Spend daily allowance gauge with payday selector, 1-tap recurring payment logger, duplicate/subscription detector, `frankfurter.dev` ECB FX sparklines, bank CSV presets, net-worth snapshots, and printable year-end tax report.
- **Native mobile & layout fixes (`v2.1`–`v2.3`)**: Native APK/IPA skips the web marketing landing page, global Back navigation stack for popups and hash routes, dual safe-area support, responsive layouts verified down to `260px`, accurate minus signs on negative balances (`formatBalance`), and Dock/header **Records** buttons that always expand and scroll straight to **All records**.

## Using the ledger

- Tap the floating **+** Dock button on Home or Records to add a record, scan a receipt (camera OCR or gallery image), use voice quick-add, paste a bank SMS, or reuse a template.
- Tap **Records** in the Dock or top navbar to expand **All records** and filter by keyword, date range, or account.
- Tap the lock icon in the top bar to mask balances as `****`. Switch between light and dark mode anytime from the header or **Menu → Settings**.
- In **Menu → Settings → Security**, set a 6–12 digit PIN and optional device unlock (WebAuthn / native biometrics). Screen lock is a local privacy screen — keep a backup before clearing site data.
- In **Statistics**, share real graph PNGs (Donut, Heatmap, 3D Cash Flow, Balance Curve, and Spending Velocity). Hidden amounts disable sharing.
- **Menu → Imports** supports bank CSV presets and JSON previews; **Budgets** tracks weekly, monthly, and yearly limits with 80% / trending alerts; **Planned payments** offers in-app reminders, `.ics` calendar exports, and native local notifications.

## Backup and recovery

Use **Settings → Backup and recovery** over HTTPS or localhost. Create a password of at least 12 characters and save it separately. **Preview recovery** verifies an archive before restoring. Restoring replaces local records, profile, preferences, plans, investments, and linked receipts (max 64 MB). It does not restore device credentials or sign-in sessions. A lost backup password cannot be reset.

## Local development & build

With Node.js 22 or newer:

```sh
npm ci
npm run build
npx astryx doctor --built out
```

- **Web (Vercel):** Import the repository root with the **Other** preset (`scripts/build-vercel.mjs` builds the Next.js static export and bundles it for Vercel).
- **Android APK:** Run `npm run sync:android` (`build:mobile` + `cap sync android`), then follow [android/BUILD.md](android/BUILD.md) to assemble and sign the release APK with JDK 21 and Android SDK 36.
- **iOS IPA:** On macOS with Xcode, run `npm run sync:ios` and `npx cap open ios`, or trigger the [iOS build workflow](https://github.com/ManuthMethnidu/OpenWalley/actions/workflows/ios-preview.yml) (`macos-15`) to produce an unsigned IPA.

## Optional hosted sync

Optional Google sign-in connects the app to Neon PostgreSQL for device-to-device ledger sync (first-come, first-served cap of 5,000 accounts). Local-only ledgers stay unlimited. [Service setup and deployment](server/README.md) · [Security notes](SECURITY.md)

## Design system & documentation

See [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) for visual tokens, typography, and motion guidelines, or visit `/system` inside the running app.

## Feedback and security

[Report a bug](https://github.com/ManuthMethnidu/OpenWalley/issues/new?template=bug.yml) · [Request a feature](https://github.com/ManuthMethnidu/OpenWalley/issues/new?template=feature.yml) · [Report a vulnerability privately](SECURITY.md)

## License

OpenWalley is licensed under the [GNU Affero General Public License, version 3](LICENSE) (`AGPL-3.0-only`). Bundled third-party components retain their respective licenses.
