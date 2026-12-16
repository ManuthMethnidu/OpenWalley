# OpenWally Security Architecture & Threat Model

> **Status:** Architecture Specification (Pre-Implementation — No Source Code Yet)  
> **Companion Documents:** [TRD.md](./TRD.md) · [APP_OVERVIEW_AND_FLOWS.md](./APP_OVERVIEW_AND_FLOWS.md) · [SCREENS_REFERENCE.md](./SCREENS_REFERENCE.md) · [DESKTOP_WEB_REFERENCE.md](./DESKTOP_WEB_REFERENCE.md)

---

## 1. Security Goals & User Commitments

OpenWally manages sensitive personal financial records, account balances, debts, loyalty barcodes, and receipt attachments. Every design control enforces five non-negotiable product commitments:

1. **Zero-Login Offline Privacy (`Continue Offline`):** Local-only use requires no account. Until users explicitly enable hosted sync, they keep their ledger on the device, send zero personal records to any server, and only touch the network if they explicitly enable cached FX rate fetches.
2. **No Third-Party Storage OAuth Permissions:** OpenWally **never** asks users for Google Drive (`appDataFolder` or full Drive), Dropbox, or OneDrive OAuth access.
3. **Closed, Authenticated Sync Channels Only:** Cross-device sync never uses public Nostr/MQTT relays, open P2P rooms, or unauthenticated endpoints. All sync traffic requires device/account authentication over `HTTPS` / `WSS` (`TLS 1.3`) between the PWA and the self-hosted Oracle VPS.
4. **Simple UX Without Sacrificing Crypto Hygiene:** Users authenticate with familiar **Email + Password** (or stay **0-login local with a client-side PIN**), plus an optional in-app **"Link a Device" QR / 8-digit pairing code** convenience shortcut—without requiring users to self-host servers or configure WebDAV/S3 keys.
5. **Defense in Depth:** Security spans five layers: (1) On-device UI privacy (`Hide Amounts` + client-side PIN lock), (2) Browser origin isolation & CSP, (3) Transport security (`TLS 1.3` + Cloudflare Proxy + CORS/Origin guards), (4) Vault cryptography (`AES-256-GCM`), and (5) Oracle VPS OS/network hardening.

---

## 2. Trust Boundaries & System Data-Flow Diagram

```mermaid
flowchart LR
    subgraph Device["Untrusted Physical Environment / User Browser"]
        UI["Next.js PWA UI + Hide Amounts"]
        PIN["Client-Side PIN Lock Gate"]
        Crypto["Client Security Worker (PIN Verifier & .owbak Backup Crypto)"]
        IDB[("IndexedDB Local Ledger + syncOutbox")]
        ImportW["Sandboxed Import/Export Worker"]
    end

    subgraph FrontendEdge["Vercel Edge CDN"]
        Assets["Static PWA Shell, Service Worker, Cached FX API"]
    end

    subgraph SyncEdge["Cloudflare Proxy / Caddy TLS 1.3"]
        WAF["WAF + Rate Limiter + TLS Termination"]
    end

    subgraph OracleVPS["Oracle Always Free VPS (2 vCPU / 6 GB RAM, ARM64)"]
        SyncAPI["Private HTTPS + WSS Sync Server (Argon2id + AES-256-GCM At-Rest)"]
        VPSDB[("SQLite WAL / Postgres Vault Store")]
        Backups["Encrypted Off-VM Snapshot Backup"]
    end

    subgraph Mail["Transactional Mail Relay (Brevo / OCI Email)"]
        SMTP["Verification & Password Reset Only"]
    end

    Assets -->|"Cached static app shell"| UI
    UI --> PIN --> Crypto <--> IDB
    UI --> ImportW --> IDB
    IDB -->|"Authenticated HTTPS/WSS over TLS 1.3 (Compressed Deltas)"| WAF --> SyncAPI
    SyncAPI <--> VPSDB
    VPSDB --> Backups
    SyncAPI -->|"<= 100-300 emails/day cap"| SMTP
```

---

## 3. Key Custody & Vault Encryption Architecture (`Profile B Selected`)

OpenWally standardizes on **Profile B — Standard TLS + Server-Encrypted Vault** so everyday users get familiar **Email + Password** sign-in and normal **"Forgot Password" email recovery** without losing their ledger if they lose a phone or forget a passphrase. *(Profile A — client-side Zero-Knowledge E2EE — remains a documented future optional power-user upgrade.)*

| Property | Profile B — Server-Encrypted Vault *(Selected v1 Architecture)* | Profile A — Zero-Knowledge Client E2EE *(Future Optional Upgrade)* |
|---|---|---|
| **Where Data Is Protected** | Encrypted in transit (**`TLS 1.3`**) and encrypted at rest on the Oracle VPS using server-managed authenticated keys (`AES-256-GCM`) | Encrypted **inside the user's browser** before upload; client holds `DEK` |
| **What the Oracle VPS Stores** | Account email, **`Argon2id` password hash**, device sessions, and **AES-256-GCM encrypted vault/delta blobs** | Same metadata + client-encrypted ciphertext blobs |
| **Forgot Password Behavior** | **Standard email reset link** restores access seamlessly (and revokes old sessions/sockets) | Email reset cannot recover old ciphertext without a saved 24-char recovery code |
| **Manual Cold Backup (`.owbak`)** | Always encrypted **client-side** using user passphrase (`Argon2id` → `AES-256-GCM`) | Client-side passphrase encrypted |

### Server-Side Cryptography & Storage Controls (`Profile B`)
- **Password Hashing (`Oracle VPS`):** Passwords arrive strictly over `HTTPS` (`TLS 1.3`) and are immediately hashed server-side using **Argon2id** (`per-account 16-byte random salt`, memory-hard parameters tuned for ARM64 concurrency); plaintext passwords are never logged or stored.
- **Encryption at Rest (`Oracle VPS`):** Each synced vault's compressed delta batches and compacted snapshots are encrypted before persisting to SQLite/Postgres using **`AES-256-GCM`** with a server Key Encryption Key (`VAULT_MASTER_KEY` injected via restricted `0600` systemd env file) wrapping a per-vault `DEK` (allowing clean key rotation without blocking DB access).
  - **IV / Nonce & AAD Binding:** Every stored blob uses a fresh CSPRNG `96-bit` IV and binds `{ vaultId, seq, schemaVersion }` in `AES-256-GCM` AAD so blob corruption, reordering, or cross-vault transplantation fails authentication immediately.
- **Backup Isolation:** Automated off-VM backups encrypt the entire VPS database snapshot with a separate offline **`age` / `GPG` public key** whose private key never resides on the Oracle VPS—so even an attacker compromising the VPS host disk cannot decrypt historical backups without the offline backup key.

---

## 4. Threat Model & Mitigations (STRIDE Matrix)

| ID | Threat / Attack Vector | Severity | Mitigation Strategy | Residual Risk / Boundary |
|---|---|---|---|---|
| **T1** | **Physical Theft / Shoulder-Surfing on Unlocked Device** | High | 1. **`Hide Amounts` privacy blur** masks numeric amounts and `%` deltas in UI.<br>2. **Client-Side PIN Lock** gates startup, PWA resume, and configurable idle timeout (`1m`/`5m`/`15m`).<br>3. Progressive PIN cooldown (`5` tries → `30s`, `1m`, `5m`, optional **"Wipe local vault after 10 failures"**). | Client PIN protects the app gate—browser `IndexedDB` is **not** hardware-backed OS Full-Disk Encryption on rooted/unlocked devices. Recommend OS device lock (`Face ID`/PIN) alongside app PIN. |
| **T2** | **XSS or Malicious Browser Script Stealing Session Tokens** | Critical | 1. Strict **`Content-Security-Policy`** (`script-src 'self'`, `object-src 'none'`, `base-uri 'none'`).<br>2. Keep refresh tokens in **`HttpOnly; Secure; SameSite=Lax`** cookies on `sync.<domain>` (excluded from JS DOM), paired with short-lived (`15m`) memory-only access JWTs.<br>3. Zero `dangerouslySetInnerHTML`; escape all user notes/payees/categories. | Malicious third-party browser extensions with broad host permissions can still inspect DOM; educate users on PWA install isolation. |
| **T3** | **Oracle VPS Database Dump / Backup Leak** | Critical | Under **Profile B**, vault blobs are encrypted at rest (`AES-256-GCM` with `VAULT_MASTER_KEY` stored outside the SQLite/Postgres DB file, AAD-bound to `{ vaultId, seq }`) and off-VM backups are sealed with a separate offline `age`/`GPG` public key. | An attacker with live root/memory shell access to the VPS could inspect keys in active memory; mitigated by strict VPS isolation (`Section 6.2`), while Profile A remains available as a future E2EE opt-in. |
| **T4** | **Credential Stuffing, Brute Force & Signup Cap/Email Exhaustion** | High | 1. Per-IP and per-account rate limits at Cloudflare WAF + Caddy/Sync API (`5` failed logins/15m triggers backoff + optional Turnstile/challenge only on abusive bursts).<br>2. Generic responses on login/forgot-password (`"If an account exists..."`) preventing email enumeration.<br>3. Separate **Verification/Reset Email Circuit Breaker**: cap new registrations/email sends inside daily Brevo (`300/day`) / OCI (`~100–200/day`, `3,000/mo`) quotas; offer local use when verification email is temporarily unavailable. | Distributed botnets without WAF rules can create noise; throttle signup bursts and enforce the first-come ceiling of 10,000 hosted accounts atomically. |
| **T5** | **Cross-Site WebSocket Hijacking (CSWSH) & Replay** | High | 1. Strict **`Origin` allowlist** check during `WSS /v1/ws` HTTP upgrade (`https://<openwally-vercel-domain>` only).<br>2. Short-lived (`60s`) single-use WebSocket auth ticket fetched via authenticated `POST /v1/ws-ticket` instead of long-lived secrets in query URLs.<br>3. Monotonic per-device sequence + AAD binding (`T3`). | Compromised client origin fails `Origin` check or leaks single `15m` ticket only. |
| **T6** | **Malicious File Imports (`CSV`/`OFX`/`XLSX`) & Receipt Attachments** | Medium | 1. Parse all uploaded files inside an isolated **Web Worker** with strict size caps (`<= 10 MB` spreadsheets, `<= 5 MB` images) and magic-byte/MIME validation.<br>2. Keep receipt photos on-device and exclude them from hosted sync. Re-encode selected images via `<canvas>` / `OffscreenCanvas` before saving/encrypting to **strip EXIF GPS coordinates & device metadata**.<br>3. Prevent ReDoS in `Automatic Rules` by banning nested quantifiers or using plain substring / RE2-safe matching. | Malformed huge XLSX zip bombs blocked by uncompressed-byte guard (`<= 25 MB`) inside worker. |
| **T7** | **CSV / Spreadsheet Formula Injection on Export** | Medium | When generating `CSV` / `XLS` exports in `Exports`, any cell value starting with `=`, `+`, `-` (non-numeric strings like `--malicious`), `@`, `\t`, or `\r` is prefixed with a single quote (`'`) unless it is strictly a validated numeric ledger column (`Number` type cell in XLSX). | Prevents Excel/LibreOffice macro execution when opening shared ledger exports. |
| **T8** | **Oracle VPS Outage or Idle Reclamation (`7-Day < 20%` Rule)** | Medium | 1. Local-first `IndexedDB` + `syncOutbox` guarantees **zero data loss** during VPS downtime or maintenance.<br>2. Recommend switching OCI tenancy to **PAYG** (staying strictly `$0.00` inside Always Free caps) to disable OCI's 7-day Always Free idle VM reclamation policy. | Single-VPS maintenance causes temporary sync delay (`"Saved locally · Sync retrying"`), never lockouts. |

---

## 5. Authentication, PIN Lock & Device Pairing Flows

### 5.1 Local-Only Mode & Client-Side PIN Lock (`Zero Server Contact`)
- **PIN Formats:** User chooses a `4`–`8` digit numeric PIN in `Settings -> Security -> PIN`.
- **Verifier Storage:** Client generates a random `16-byte` salt and hashes `PIN` with `PBKDF2-SHA256` (`210,000` iterations) → stores `{ salt, hash, failedAttempts, lockedUntil, lockOnResume, autoWipeOnMaxFail }` locally in `IndexedDB` (`app_security` store).
- **Brute-Force Protection:** Failed attempts trigger local persistent exponential delays stored in `IndexedDB`: `1–4` fails (instant retry) → `5` fails (`30s`) → `6` (`2m`) → `7` (`10m`) → `8+` (`30m` or optional local data wipe after `10` failures if user opted in).
- **Optional Biometric Quick-Unlock:** Where platform WebAuthn is available (`Face ID` / `Touch ID` / Android Fingerprint matching the reference app's `Security -> Fingerprint` option), allow platform WebAuthn local assertion to unlock the active session gate (keeping PIN as mandatory fallback).

### 5.2 Email + Password Signup, Login, Password Reset & Optional QR Pairing

```mermaid
sequenceDiagram
    autonumber
    participant Client as Browser PWA
    participant VPS as Oracle VPS (/v1/auth, /v1/sync)
    participant Mail as Brevo / OCI Email

    Note over Client,VPS: Registration & Profile B Vault Init
    Client->>VPS: POST /v1/auth/register { email, password } (over TLS 1.3)
    VPS->>VPS: Check daily email budget and hash password with Argon2id
    VPS->>VPS: Create account within 10,000-account cap atomically, then initialize vault
    VPS->>Mail: Send 1-time verification code / link
    VPS-->>Client: 201 Created (pending verification)

    Note over Client,VPS: Subsequent Device Sign-In & Forgot-Password Reset
    Client->>VPS: POST /v1/auth/login { email, password, deviceMeta }
    VPS->>VPS: Verify Argon2id password hash
    VPS-->>Client: 200 OK { accessToken (15m), Set-Cookie: refreshToken (HttpOnly) }
    Client->>VPS: GET /v1/sync/pull -> decrypts vault at rest on VPS -> streams compressed deltas over TLS

    Note over Client,VPS: Password Reset (Profile B Seamless Recovery)
    Client->>VPS: POST /v1/auth/forgot { email } -> Mail sends short-lived reset token
    Client->>VPS: POST /v1/auth/reset { token, newPassword }
    VPS->>VPS: Update Argon2id hash + REVOKE all prior device refresh tokens & active WSS sockets
```

- **Optional Quick Device Link (QR / 8-Digit Code in Settings):** Already-logged-in users can optionally tap `Settings -> Sync Devices -> Link Another Device` to generate a single-use `120-second` pairing session transferring a scoped device session grant to a nearby phone/laptop without retyping their password.
- **Session Hygiene & Revocation:**
  - `GET /v1/devices` lists active paired browsers/phones (`deviceName`, `lastSeenAt`, `createdAt`).
  - `DELETE /v1/devices/:id` revokes refresh tokens immediately and disconnects active WebSockets for that device.
  - `DELETE /v1/account` deletes all server user rows, encrypted blobs, and device sessions cleanly (parity with the reference app's `Delete Profile and all data`).

### 5.3 Portable Offline Encrypted Backup (`.owbak`)
The current web release uses Web Crypto. The binary file contains the five-byte `OWBK1` identifier, a random 16-byte salt, a random 12-byte IV, and AES-256-GCM ciphertext with a 128-bit authentication tag. The identifier is authenticated as additional data. PBKDF2-HMAC-SHA256 derives the key using 600,000 iterations. See [backup.js](design/screens/backup.js). The local ledger itself remains unencrypted.

The original design below describes a future Argon2id format. It would require a separate format identifier and backward-compatible recovery.
- Export bundles the full JSON ledger + attachments into a versioned binary/JSON container encrypted with a user-supplied backup passphrase via `Argon2id` → `AES-256-GCM` (`{ format: "owbak", version: 1, kdf: "argon2id", salt, iv, ciphertextWithTag }`), saved cleanly via standard OS file download / Web Share sheet.

---

## 6. PWA Headers, Oracle VPS Hardening & Privacy Controls

### 6.1 Vercel Next.js Security Headers (`next.config`)
| Header | Required Policy | Purpose |
|---|---|---|
| **`Content-Security-Policy`** | `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self' https://sync.<domain> wss://sync.<domain>; worker-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'` | Blocks third-party script injection while allowing WebCrypto/Barcode WASM workers and direct Oracle sync (`'wasm-unsafe-eval'` strictly only if chosen Argon2/ZXing WASM requires it; prefer non-eval streaming WASM where supported). |
| **`Strict-Transport-Security`** | `max-age=63072000; includeSubDomains; preload` | Enforces HTTPS everywhere. |
| **`X-Content-Type-Options`** | `nosniff` | Prevents MIME-type confusion attacks. |
| **`Referrer-Policy`** | `no-referrer` | Prevents route URLs or query parameters leaking externally. |
| **`Permissions-Policy`** | `camera=(self), geolocation=(), microphone=()` | Allows camera **only** upon explicit user tap on `Loyalty Cards` barcode scanner; blocks geolocation in v1 (`Locations` = Coming soon). |

### 6.2 Oracle Always Free VPS (`ARM64`) Hardening Baseline
1. **Network Perimeter (`OCI Security List` + host `nftables`):**
   - Expose **only ports `80` and `443`** publicly, configured with Cloudflare `Full (Strict)` TLS + Authenticated Origin Pulls (or Cloudflare IP allowlist) so attackers cannot bypass Cloudflare WAF rate limits to hit the VPS IP directly.
   - Lock SSH (`22`) strictly to key-based auth (`PasswordAuthentication no`) over a private Tailscale interface or explicit admin IP.
2. **Process & Data Isolation:**
   - Run the sync backend as a dedicated unprivileged Linux user (`openwally`) under systemd (`ProtectSystem=strict`, `ProtectHome=true`, `NoNewPrivileges=true`, `PrivateTmp=true`).
   - Run automated daily encrypted off-VM snapshots of SQLite WAL / Postgres volumes so a single VM hardware/reclamation failure is recoverable.
3. **Logging & GDPR/Privacy Hygiene:**
   - Logs contain opaque `vaultId` hashes, latency, HTTP status, and error codes—**never** plaintext emails, IP addresses beyond short-term rate-limit windows, passwords, reset/refresh tokens, or financial payloads.
   - Analytics & crash reporting are **opt-out / disabled by default** (zero third-party tracking SDKs like Meta/Google Analytics in this FOSS build).
