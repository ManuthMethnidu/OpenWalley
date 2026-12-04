# OpenWally Technical Requirements Document (TRD)

> **Status:** Technical specification with a local prototype and a self-hosted trial sync implementation  
> **Companion Documents:** [PRODUCT.md](../PRODUCT.md) · [SECURITY.md](./SECURITY.md) · [APP_OVERVIEW_AND_FLOWS.md](./APP_OVERVIEW_AND_FLOWS.md) · [SCREENS_REFERENCE.md](./SCREENS_REFERENCE.md) · [DESKTOP_WEB_REFERENCE.md](./DESKTOP_WEB_REFERENCE.md) · [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)

---

## 1. System Architecture Overview

OpenWally is a free, open-source, offline-first Next.js Progressive Web App for mobile and desktop. Anyone can use the full local app without an account. Hosted sync on the 6 GB Oracle VPS is open to the first 10,000 registrations. The full feature set stays in scope. Phone-to-desktop ledger sync is required for the first trial. Zero hosting spend is a hard limit. Pause registrations before consuming available free resources, even below 10,000 accounts. Sustainable concurrency and storage on the VPS still need to be measured.

A local user can enable sync later. After successful registration and verification, the first sync copies the existing ledger into the new vault using its existing record IDs. Retrying an interrupted upload must preserve edits and avoid duplicates. When registration is full, show “Hosted signup is full” and offer “Continue locally.” Existing users can still sign in and sync. Receipt photos stay on the device that added them.

```mermaid
flowchart TB
    subgraph Client["User Browser / Installed PWA (Mobile & Desktop)"]
        UI["Next.js App Router UI (Client-First Ledger & Analytics)"]
        SW["PWA Service Worker (Precache App Shell & Static Assets)"]
        Worker["Web Workers (Analytics Rollups, CSV/OFX/XLSX, Crypto, Barcode)"]
        IDB[("IndexedDB (Source-of-Truth Store + syncOutbox)")]
        BC["BroadcastChannel + Web Locks (Cross-Tab Sync & Single-Writer Lock)"]
    end

    subgraph Vercel["Vercel Hobby (Frontend Delivery & Cached Public Endpoints)"]
        CDN["Edge CDN (HTML Shell, JS/CSS Chunks, Icons)"]
        FXProxy["Cached Route Handler (/api/fx/latest, 12h Edge Cache)"]
    end

    subgraph EdgeProxy["Cloudflare Proxy / Caddy TLS 1.3"]
        CF["DDoS Shield, Rate Limit, Origin TLS Termination"]
    end

    subgraph OracleVPS["Oracle Always Free VPS (2 vCPU / 6 GB RAM, ARM64 aarch64)"]
        SyncServer["Lean Sync & Auth Backend (ARM64 Go / Bun / Node Binary)"]
        VPSDB[("SQLite WAL Mode (or Postgres) Vault + Device Store")]
        Snapshot["Automated Off-VM Encrypted Backups"]
    end

    subgraph External["Free-Tier External Utilities"]
        EmailAPI["Brevo (300/day) or OCI Email Delivery (3,000/mo)"]
        PublicFX["Free Upstream FX Rates API (Cached -> Shared)"]
    end

    UI <--> SW
    UI <--> Worker
    UI <--> BC
    Worker <--> IDB
    SW <-->|"Cold install / updates only"| CDN
    UI -->|"Optional manual/periodic refresh"| FXProxy --> PublicFX
    Worker <-->|"Authenticated HTTPS + WSS (TLS 1.3 Compressed Deltas)"| CF --> SyncServer
    SyncServer <--> VPSDB
    VPSDB --> Snapshot
    SyncServer -->|"Verification & password reset only"| EmailAPI
```

### Core Architectural Principles
1. **Local-First Execution:** All Phase 1 user actions read and write **IndexedDB** immediately (`< 16 ms` UI response). Neither `Continue Offline` nor transient VPS outages ever block transaction capture, budgeting, or analytics.
2. **Separation of Concerns Between Vercel and Oracle VPS:**
   - **Vercel** serves the installable Next.js PWA and static/public routes + edge-cached public FX rates—**never** handling per-user sync traffic or WebSockets.
   - **Oracle VPS** handles **only** account auth, device management, encrypted vault storage, and live WebSocket sync wakeups (`sync.<domain>`).
3. **Closed, Non-Drive Sync:** Zero Google Drive OAuth dependencies and zero public relays; devices talk exclusively to the user's private vault endpoint over authenticated `HTTPS`/`WSS`.

---

## 2. Capacity, Hosting & Free-Tier Engineering (10,000 Hosted Accounts at \$0)

| Layer | Platform & Planning Assumptions | Bottleneck Risk at 10,000 Hosted Accounts | Required Engineering Mitigation |
|---|---|---|---|
| **Frontend PWA Host** | **Vercel Hobby (`$0`, non-commercial):** `1,000,000` CDN/Edge requests/mo, `100 GB` transfer/mo, `1,000,000` fn invocations/mo, `4` CPU-hrs/mo (hard-pauses on limit breach) | Repeated app opens across 10k users fetching multiple JS/CSS/RSC chunks can easily cross `1M` CDN requests/mo. | 1. Mandatory **PWA Service Worker precaching** so repeat opens serve JS/CSS/HTML from local cache (`0` Vercel CDN requests).<br>2. Disable noisy `<Link prefetch>` (`prefetch={false}`) on sidebar, record lists, and analytics tabs so hovering does not trigger RSC payloads.<br>3. All sync calls target `sync.<domain>` directly, bypassing Vercel completely. |
| **FX Exchange Rates Proxy** | Vercel Edge / ISR route (`/api/fx/latest`) | Fetching FX rates directly per user from upstream free APIs hits client CORS issues or upstream quotas. | Shared server response cached `12h–24h` (`Cache-Control: public, s-maxage=43200, stale-while-revalidate=86400`), reducing 10k users to **~2 upstream API fetches/day** total. |
| **Sync & Database Backend** | **Oracle Always Free VPS:** `2` OCPUs, `6 GB` RAM (`ARM64`), `200 GB` block storage pool, `10 TB/mo` outbound egress | 1. Always Free idle reclamation (`< 20%` CPU, network, AND memory over 7 days).<br>2. Single-VM reboot/failure risk.<br>3. `6 GB` RAM ceiling with thousands of concurrent sockets. | 1. Target `linux/arm64` native runtime (Go / Bun / Node) + **`SQLite` in WAL mode** (or tuned Postgres), budgeting `< 1.2 GB` active service + page cache memory so thousands of idle WSS connections stay comfortably under `6 GB`.<br>2. Recommend OCI **PAYG** billing tier staying within `$0.00` Always Free quotas to disable idle reclamation.<br>3. Automated daily off-VM encrypted backups + Cloudflare Proxy (`Full (Strict)`) in front of VPS. |
| **Transactional Email** | **Brevo Free (`300/day`)** or **OCI Email Delivery (`3,000/mo`, `~100–200/day`)** | Launch-week signup bursts or magic-link logins blow through `100–300/day` quickly; OCI blocks raw port `25`. | 1. Use **Email + Password** so daily logins send **0 emails**.<br>2. Reserve emails strictly for initial email verification & password resets.<br>3. Check the daily verification email budget separately from the 10,000-account limit. Offer a later retry for a temporary email limit and local use in either case. |

### Estimated resource footprint at 10,000 hosted accounts

At the assumed 250–500 KB per compressed ledger, 10,000 ledgers occupy roughly 2.5–5 GB before indexes, retained deltas, database logs, and backups. Receipt photos consume device storage only. Estimate monthly traffic from observed sync frequency, delta size, and full-ledger restores.

---

## 3. Client-Side Storage Engine & Domain Data Model

### 3.1 Storage Selection: `IndexedDB` + `BroadcastChannel` + `Web Locks`
- **Primary Store:** `IndexedDB` (via a typed wrapper such as `Dexie.js`) rather than `OPFS SQLite-WASM` in v1.
  - **Rationale:** Works reliably across iOS Safari PWA, Android Chrome, and Desktop Firefox without requiring strict cross-origin isolation (`COOP`/`COEP`) headers or complex single-tab OPFS file lock arbitration.
- **Cross-Tab Coordination:** Use `navigator.locks` around sync flush cycles + `BroadcastChannel("openwally-ledger")` so edits in Tab A reflect reactively in Tab B (`< 50 ms`).

### 3.2 Numeric Money & Precision Standard
- **Strict Rule (Eliminates Float Drift & Reference `INT32` Bug):** Store all monetary amounts as **signed 64-bit integer minor units** (`BigInt` serialized cleanly as base-10 strings or safe integer cents up to `±9e15` minor units, scaled by `currency.decimalDigits`, e.g., `2` for `USD`/`LKR`, `0` for `JPY`).
- Never use JavaScript IEEE-754 floats (`number` arithmetic) for ledger balances, split sums, or dashboard totals, and guard UI radial gauge ratios cleanly against zero/infinite denominators so overflow artifacts (like the `2147483...` defect observed in the studied reference app) cannot occur.

### 3.3 Core Local Entities (Parity with Mobile + Web Modules)

Every synced entity stores sync metadata: `{ id (ULID/UUIDv7), hlc, updatedAt, deletedAt (nullable tombstone), version }`.

| Entity Table | Key Fields & Relationships | Notes / Invariants |
|---|---|---|
| `accounts` | `id`, `name`, `kind` (`manual`\|`file_import`), `accountType` (`cash`\|`checking`\|`savings`\|`credit_card`\|`loan`\|`other`), `accountNumberMasked`, `initialAmountMinor`, `currencyCode`, `colorHex`, `minBalanceEnabled`, `minBalanceMinor`, `maxBalanceEnabled`, `maxBalanceMinor`, `excludeFromStats`, `isArchived`, `sortOrder` | Displayed balance is **always derived deterministically** from `initialAmountMinor + SUM(posted records)`—never blindly synced as a mutable total. |
| `records` | `id`, `type` (`income`\|`expense`\|`transfer`), `accountId`, `transferAccountId` (nullable), `transferCounterpartyOutside` (`boolean`), `amountMinor`, `currencyCode`, `refAmountMinor` (cached rate snapshot at entry time), `categoryId`, `labelIds[]`, `dateEpochMs`, `note`, `payee`, `paymentType`, `status` (`reconciled`\|`cleared`\|`uncleared`), `splitParentId` (nullable), `warrantyMonths`, `plannedPaymentId`, `debtId`, `attachmentIds[]` | Transfers update source & destination accounts atomically (`transferPairId` or unified transfer record). Split children sum strictly to parent `amountMinor`. |
| `categories` | `id`, `parentId` (nullable), `name`, `iconKey`, `colorHex`, `nature` (`must`\|`need`\|`want`), `isSystem`, `isHidden`, `sortOrder` | Supports pre-seeded 11-parent taxonomy (`Food & Drinks`, `Shopping`, `Housing`, `Transportation`, `Vehicle`, `Life & Entertainment`, `Communication, PC`, `Financial expenses`, `Investments`, `Income`, `Others`) + nested user subcategories. |
| `labels` | `id`, `name`, `colorHex`, `autoAssign`, `archived` | Many-to-many join or indexed string array on `records`, `templates`, `budgets`, `planned_payments`. |
| `templates` | `id`, `name`, `type`, `amountMinor`, `accountId`, `categoryId`, `paymentType`, `labelIds[]`, `note`, `payee` | Powers FAB quick speed-dial shortcuts on mobile and template dropdown in desktop `+ Record` modal. |
| `saved_filters` | `id`, `name`, `typeFilter`, `confirmFilter`, `accountIds[]`, `categoryIds[]`, `labelIds[]`, `currencyCodes[]`, `paymentTypes[]`, `statuses[]`, `transfersMode`, `debtsMode`, `minAmountMinor`, `maxAmountMinor`, `searchText` | Shared seamlessly between `Records`, `Analytics`, and Dashboard widgets. |
| `automatic_rules` | `id`, `name`, `ruleKind` (`income_expense`\|`transfer`), `keywords[]`, `matchType` (`income`\|`expense`\|`any`), `fromAccountId`, `toAccountId`, `assignCategoryId`, `assignLabelIds[]`, `enabled` | Evaluated locally on CSV/OFX import and optionally triggered on new manual record save ("Add Automatic Rule from Record"). |
| `budgets` | `id`, `name`, `period` (`weekly`\|`monthly`\|`yearly`\|`custom`), `limitMinor`, `currencyCode`, `categoryIds[]`, `accountIds[]`, `labelIds[]`, `alertTrendingOver`, `alertOverBudget` | Evaluates spend progress + pro-rata pace (`Trending Over`) on local worker. |
| `planned_payments` | `id`, `type`, `name`, `categoryId`, `accountId`, `amountMinor`, `currencyCode`, `paymentType`, `payee`, `frequency` (`one_time`\|`recurrent`), `rruleSpec`, `startDateMs`, `nextOccurrenceMs`, `notifyMode`, `note`, `labelIds[]`, `status` | Occurrence generator stores an idempotent `(plannedPaymentId, occurrenceDate)` key so multi-device clients never create duplicate reminder entries. |
| `goals` | `id`, `name`, `targetMinor`, `savedMinor`, `currencyCode`, `targetDateMs`, `iconKey`, `colorHex`, `note`, `status` (`active`\|`paused`\|`reached`), `reachedAtMs` | Transitions `active -> reached` are monotonic in HLC conflicts (matching the reference app's irreversible completion warning unless explicitly rolled back via undo toast). |
| `debts` | `id`, `direction` (`lent`\|`borrowed`), `personName`, `description`, `accountId`, `initialMinor`, `remainingMinor`, `currencyCode`, `startDateMs`, `dueDateMs`, `status` (`active`\|`closed`\|`forgiven`), `linkedRecordIds[]` | Initial creation and repayments generate linked `records` inside the ledger so `Accounts` and `Debts` never drift. |
| `shopping_lists` & `shopping_items` | List: `id`, `name`, `archived`; Item: `id`, `listId`, `name`, `estimatedMinor`, `checked`, `sortOrder` | Supports bulk "Convert checked items to Expense Record" flow. |
| `warranties` | `id`, `recordId` (nullable), `title`, `purchaseDateMs`, `months`, `expiresAtMs`, `note`, `attachmentIds[]` | Linked directly when adding `Warranty` metadata to an expense record. |
| `loyalty_cards` | `id`, `merchantName`, `cardNumber`, `symbologyHint` (`1d_barcode`\|`2d_qr`\|`auto`), `colorHex`, `note` | Auto-infers QR (`http`/`https` or long text) vs 1D Code128/EAN barcode rendering when `auto`. |
| `currencies` | `code`, `name`, `symbol`, `decimalDigits`, `rateToRef`, `isReferential`, `manualOverride`, `fxUpdatedAtMs` | Base/Referential currency (`isReferential: true`) blocks manual rate edits with friendly notice. |
| `attachments` | `id`, `mimeType`, `byteLength`, `encryptedOrCompressedBlob`, `createdAtMs` | Client re-encodes receipt images to compressed JPEG/WebP (`<= 250 KB`, EXIF stripped) before saving on the device. Exclude photo blobs and their local attachment IDs from initial sync, deltas, and snapshots, including those for records and warranties. Applying a remote edit preserves local photo links on the same record. |
| `sync_outbox` & `sync_meta` | Outbox: `opId`, `entityTable`, `entityId`, `opType` (`upsert`\|`delete`), `payload`, `hlc`, `queuedAtMs`; Meta: `lastSyncedSeq`, `vaultId`, `deviceId`, `syncPausedReason` | Survives offline work and VPS downtime seamlessly. |

---

## 4. Offline-First Sync & Conflict Resolution Protocol

### 4.1 Batching & WebSocket Wakeup Flow
1. **Local Mutation:** User edits a record → UI writes to `IndexedDB` + appends mutation to `sync_outbox`.
2. **Debounced Push (`2–5s` burst window):** If online and authenticated, a Sync Worker collects all pending mutations in `sync_outbox`, packs them into 1 compressed (`deflate`) delta envelope (`max ~512 KB`/batch), and transmits it over `TLS 1.3` via `POST /v1/sync/push` (where the Oracle VPS encrypts the stored envelope at rest under **Profile B**).
3. **Real-Time Multi-Device Wakeup:**
   - Connected tabs maintain a single WebSocket per browser origin (`SharedWorker` or `Web Locks`-elected leader tab → `WSS /v1/ws`) using a short-lived ticket (`POST /v1/ws-ticket`).
   - Upon accepting `push` for `vaultId` from `Device A`, the Oracle VPS broadcasts a tiny wakeup frame (`{ type: "sync_notify", latestSeq }`) to all **other** active connections for `vaultId` (`Device B`).
   - `Device B` pulls only missing envelopes via `GET /v1/sync/pull?since_seq=N`, merges deltas deterministically, updates `IndexedDB`, and notifies open UI views over `BroadcastChannel`.
4. **Offline & Quota Graceful Queueing:** If `WSS` or `HTTPS` fails (subway offline, VPS maintenance, or server throttling `429`), mutations remain queued safely in `sync_outbox` with jittered exponential retry (`2s`, `5s`, `15s`, `60s`, plus instant flush on browser `online` / `visibilitychange` focus).

### 4.2 Conflict Resolution Rules (No Silent Data Loss)
- **Ordering:** Hybrid Logical Clock (`HLC = <wallMs, counter, deviceId>`) attached to every record change on creation/edit so clock skew between phone and laptop stays deterministic.
- **Record/Entity Merge:** Last-Write-Wins (`LWW`) keyed by `HLC` per entity record (`(table, id)`). Soft deletions set `deletedAt` tombstones (retained until snapshot compaction + grace period so offline devices don't resurrect deleted records).
- **Ledger Integrity:** Because `accounts` balances are computed dynamically from `initialAmountMinor + SUM(records)` rather than synced as a single `currentBalance` integer, logging one expense on Mobile while logging another offline on Desktop merges cleanly into **both** records existing and the **correct combined balance**.
- **Snapshot Compaction:** Once a vault accumulates `> 200` delta envelopes since its last checkpoint, the next active online client runs a compaction pass: takes current full local state → compresses 1 `snapshot` checkpoint at `baseSeq = latestSeq` → uploads `POST /v1/sync/compact` (stored encrypted at rest on VPS) so the VPS prunes old delta chunks `<= latestSeq` and newly paired devices download 1 compact snapshot instead of replaying thousands of old edits.

---

## 5. Module-by-Module Technical Requirements (Phase 1 Parity)

1. **Onboarding (Mobile & Desktop Web Setup Parity):**
   - **Phone / Mobile (`<768px`):** Complete single-column guided onboarding flow:
     1. **6-Slide Educational Carousel** explaining local-first privacy, budgeting, goals, and multi-device sync.
     2. **Mode Gate:** Clear offline feature summary + **`Continue Offline (Local-Only)`** vs **`Sign Up / Log In with Email`** (`Profile B`).
     3. **Guided Setup Steps (Parity with Desktop):** **Optional Client-Side PIN Lock** → **Step 1: `Select Base Currency`** (searchable currency combobox) → **Step 2: `Set Initial Cash Balance`** (quick numeric/calculator input) → **Step 3: `Success!`** landing straight on `Home` with the configured `Cash` account ready.
   - **Desktop (`>=768px`):** Adapts the studied horizontal 3-step setup stepper (`1. Mode & Base Currency` → `2. Initial Cash Balance` → `3. Success!`), eliminating the reference app's forced cloud login barrier while optionally pairing with a mobile device via Email login or QR link.
2. **Home & Records Workspace:**
   - Mobile: `Home` (`Accounts` + `Budgets & Goals` tabs, customizable dashboard cards, health gauges, `Hide Amounts` blur), Calculator Quick-Add with `INCOME`/`EXPENSE`/`TRANSFER` modes and `<` slide-out metadata, Split records, `Reconciled`/`Cleared`/`Uncleared`.
   - Desktop (`>=1024px`): Sticky top navbar (`Dashboard`, `Accounts`, `Records`, `Analytics`, `Budgets`, `Planning` [Goals/Planned/Debts], `Tools` [Shopping/Warranties/Loyalty/Rates/Imports/Exports] + global `+ Record` 2-col modal); 3-column Dashboard grid incl. `Spending calendar`; persistent `~260px` left filter sidebar on `Records` & `Analytics` with `Amount range` slider, bulk actions (`Select all`, `Edit`, `Export`, `Delete`, `Solve Duplicities`), and `Record list density` (`Low`/`Medium`/`High`).
3. **Analytics Web Worker & Charts (`< 50 ms` UI Updates):**
   - Run period filtering, `Must`/`Need`/`Want` rollups, multi-currency FX normalization, and chart series generation inside a dedicated Web Worker with an LRU query cache (`key = filterHash + latestMutationCounter`).
   - Full parity for all 7 Statistics tabs (`Balance`, `Outlook`, `Cash-flow`, `Spending`, `Credit`, `Reports`, `Assets`) + desktop `Advanced Charts` dynamic query builder (`Type`, `Graph type`, `Group by`, `Granularity`).
4. **File Import, Duplicate Solver & Exports:**
   - `Imports`: Parse `CSV`, `OFX`/`QFX`, and `XLS`/`XLSX` strictly inside a Web Worker (`<= 10 MB`), present column mapping preview, apply enabled `Automatic Rules`, and detect duplicates (`same account + same amountMinor + date within ±48h + fuzzy note/payee`) feeding `Solve Duplicities`.
   - `Exports`: Generate sanitized `CSV` (with formula-injection quoting per [SECURITY.md](./SECURITY.md)), `XLSX`, `PDF` summary report, and encrypted `.owbak` vault backup—100% client-side with zero server processing.
5. **Loyalty Barcodes & Scanners:**
   - Generate crisp client-side SVG/Canvas 1D (`Code128`/`EAN-13`) or 2D (`QR`) codes dynamically based on card value.
   - Camera scan on supported mobile/desktop browsers: use native `BarcodeDetector` API where available, lazily loading a lightweight WASM fallback decoder inside a Worker only when the user taps `Scan Card`.
6. **FX Rates & Locations:**
   - **FX Rates:** Fetch cached rates from Vercel `/api/fx/latest` (`12h–24h` CDN cache) on opt-in/manual refresh, persist in `currencies` IndexedDB table for offline conversion, display 3 customizable home FX pairs (`Currency rates`), and support manual overrides (blocked on referential base currency).
   - **Locations:** Render clean `"Locations — Coming soon"` informational view/card in drawer/Tools without requesting browser `geolocation` permissions in v1.

---

## 6. Oracle VPS Backend REST & WebSocket Contract (Non-Code Spec)

Base Origin: `https://sync.<domain>` / `wss://sync.<domain>`

| Endpoint / Channel | Method / Type | Purpose & Key Payload Contract | Error & Throttling Semantics |
|---|---|---|---|
| `/v1/health` | `GET` | Liveness + current free-tier signup capacity status (`{ acceptingSignups, reason }`) | `200 OK` |
| `/v1/auth/register` | `POST` | Atomically enforces the 10,000-account ceiling when creating a hosted account (`email`, `password` over TLS → `Argon2id` hash + per-vault `DEK` wrapped at rest); queues verification email via Brevo/OCI | `201`, `429` rate limit, `503` with distinct reasons for hosted signup full or temporary verification email limit |
| `/v1/auth/verify` | `POST` | Confirms verification token | `200 OK`, `400` expired/invalid |
| `/v1/auth/login` | `POST` | Verifies `email` + `password` (`Argon2id`) → issues short-lived `accessToken` (`15m`) + `HttpOnly` device refresh cookie | `200 OK`, `401` generic invalid error, `429` |
| `/v1/auth/refresh` | `POST` | Rotates refresh token cleanly | `200 OK`, `401` if device revoked |
| `/v1/auth/forgot` & `/v1/auth/reset` | `POST` | Sends password-reset link (`Brevo`/`OCI`); updates `Argon2id` hash & revokes all prior device tokens / WSS sockets (`Profile B` seamless recovery) | `200 OK` generic response, `429` |
| `/v1/devices` & `/v1/devices/:id` | `GET` / `DELETE` | Lists active sessions or revokes specific device + drops its WSS sessions | `200 OK` |
| `/v1/pair/init` & `/v1/pair/claim` | `POST` | Optional `120s` device-link exchange slot (`Settings -> Link Another Device`) issuing a scoped device refresh/access pair | `201`/`200`, `410` expired |
| `/v1/ws-ticket` | `POST` | Issues single-use `60s` WebSocket auth ticket so long-lived secrets never enter WS URLs | `200 OK` |
| `/v1/sync/push` | `POST` | Accepts compressed delta batch (`baseSeq`, `hlcMax`, `payloadBlob`, `schemaVersion`) → encrypts at rest (`AES-256-GCM` + AAD), commits monotonic `seq` to SQLite WAL/Postgres, broadcasts WS wakeup | `200 { latestSeq }`, `409 { latestSeq }` if client needs pull first |
| `/v1/sync/pull` | `GET` | Decrypts at-rest vault records inside TLS session & streams latest compacted snapshot + deltas `> since_seq` | `200`, `304` if up to date |
| `/v1/sync/compact` | `POST` | Replaces envelopes `<= checkpointSeq` with 1 encrypted-at-rest compacted snapshot atomically | `200` |
| `/v1/account` | `DELETE` | Permanently deletes user account, device tokens, snapshots, and delta rows | `200` |
| `/v1/ws` | `WSS` | Private authenticated socket (`Origin` checked + `ticket` verified); server pushes `{ type: "sync_notify", latestSeq }`; client reconnects with exponential jitter (`1s..30s`) | Close `4001` unauthorized, `1008` policy |

---

## 7. Non-Functional Requirements, Performance SLAs & Verification Matrix

### Performance & Reliability Targets
| Metric | Target | Verification Method |
|---|---|---|
| **Offline Cold Start (Installed PWA)** | `< 1.5s` interactive on mid-tier Android (`Service Worker` cache hit) | Lighthouse PWA + Chrome DevTools Offline throttle test |
| **Quick-Add Save Latency** | `< 30 ms` local IndexedDB commit + instant UI feedback | Automated Playwright timing assertion |
| **Analytics / Filter Recalculation (`10,000` records)** | `< 50 ms` inside Analytics Web Worker | Synthetic `10k`-record benchmark harness |
| **Sync Propagation Between Active Devices** | `< 2s` median (`push` → `WSS` wakeup → `pull` → UI update) | Two-browser Playwright real-time sync E2E test |
| **PWA Network Budget Compliance** | Repeat cold opens generate **`0` static asset hits** to Vercel origin when SW active | Network tab verification across hard/normal reloads |
| **VPS Outage Continuity** | `100%` ledger read/write functionality retained while sync VPS returns `503`/timeout; zero lost `sync_outbox` ops on recovery | Fault-injection E2E test (offline toggle & simulated `503`) |

### Mandatory Verification Suites (Before Any Release)
1. **Unit & Property Tests:**
   - `BigInt` minor-unit math, split-record sum invariants, multi-currency conversion rounding, and `INT32`-overflow resistance (`> 2^31` amounts).
   - `HLC` deterministic LWW merge order, tombstone preservation, and `Account` balance recomputation from concurrent offline phone/desktop edits.
   - Planned payment recurrence calculation across leap years, month-end (`31st` → `28th/30th`), and DST boundaries.
2. **Security Tests:**
   - Server vault encryption-at-rest `AES-256-GCM` round-trip + `AAD` cross-vault/sequence tamper rejection; `.owbak` passphrase encryption round-trip.
   - Password reset (`Profile B`) revoking all existing device refresh tokens & active WebSockets.
   - Local PIN brute-force cooldown persistence across page reloads + optional wipe trigger.
   - `CSV` formula-injection escaping (`=`, `+`, `-`, `@`) + receipt EXIF metadata stripping check.
   - WebSocket `Origin` spoofing rejection test on `/v1/ws`.
3. **End-to-End & UI Verification:**
   - Guided first-run onboarding on **both** Mobile (`390×844` carousel + mode + Base Currency + Cash Balance) and Desktop (`1440×900` 3-step wizard), verifying `Continue Offline` (zero sync traffic) and `Email + Password` sync flows.
   - Full mobile (`390×844`) & desktop (`1440×900`) viewport checks across all Phase 1 routes (`/budgets`, `/goals`, `/planned-payments`, `/debts`, `/analytics/*`, `/settings/*`, `/locations` "Coming soon").
