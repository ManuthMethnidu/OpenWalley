# Desktop Web Reference

> **Subject:** Reference Finance App — Desktop Web  
> **Viewport Studied:** Desktop (`1440×900` and `1024×640`), authenticated read-only inspection (`Dark` default theme matching browser).  
> **Companion Documents:**
> - [PRODUCT.md](../PRODUCT.md) — OpenWally product requirements, Phase 1 scope & decided infrastructure.
> - [APP_OVERVIEW_AND_FLOWS.md](./APP_OVERVIEW_AND_FLOWS.md) — Mobile Android flows, domain model & taxonomy.
> - [SCREENS_REFERENCE.md](./SCREENS_REFERENCE.md) — Mobile Android screen-by-screen catalog.
> - [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) — Mobile design system tokens & components.
> - [SECURITY.md](./SECURITY.md) — Authentication, PIN lock, E2EE / key custody & threat model.
> - [TRD.md](./TRD.md) — Technical requirements (Vercel PWA + Oracle VPS sync architecture).

---

## 1. Desktop Web Visual Identity & Key Tokens (Measured)

Unlike the Android app's periwinkle-blue (`#6098eb`) dark-mode accent over `#121212`, the **Desktop Web** app keeps **Emerald Green** as the primary interactive brand accent in Dark Mode over an **OLED pure-black canvas**:

| Role | Measured Hex | Usage |
|---|---|---|
| Global Canvas | `#000000` | Main viewport backdrop behind cards and sidebars |
| Card / Sidebar Surface | `#1a1a1a` | Dashboard cards, filter sidebars, account rows, settings panels |
| Elevated Header / Panel | `#242424` | Sub-headers, table headers, hover surfaces |
| Modal Split Surfaces | `#2b2b2b` / `#373737` | 2-column `+ Record` modal (left core column vs right `Other details`) |
| Subtle Borders / Inputs | `#2e2e2e` / `#3b3b3b` | 1px card strokes, input fills, hairline dividers |
| Primary Brand Emerald | `#009360` / `#00aa6f` | `+ Record`, `+ Add Card`, `Add record`, `Upgrade`, range sliders, switches |
| Active Nav / Sidebar Pill | `#123e2f` / `#14563f` | Selected top navbar pill and active Settings sidebar row |
| Account Card Tint | `#18272e` | Dashboard `Cash` account quick-tile backdrop |
| Expense / Alert Red | `#fa5252` | Active `Expense` tab underline, negative currency values, negative delta pills |
| Positive / Safe Teal-Green | `#00bfa5` / `#21cb87` | Chart segments, positive % pills, gauge safe zone |

*(Note: Web supports `Same as browser`, `Light`, and `Dark` theme modes plus `Low`, `Medium`, and `High` record list density in `Settings -> General`.)*

---

## 2. Global Desktop Chrome

### Sticky Single-Row Top Navbar
- **Left Cluster:** Green rounded-square app logo (`/dashboard`) + 6 horizontal route links:
  1. `Dashboard` (`/dashboard`)
  2. `Accounts` (`/accounts`)
  3. `Records` (`/records`)
  4. `Analytics` (`/analytics`)
  5. `Investments` (`/investments`)
  6. `Imports` (`/imports`)
  *(Active route receives a dark emerald `#14563f` rounded pill highlight.)*
- **Right Cluster:**
  - Primary emerald pill CTA **`+ Record`** (opens the 2-column `Add record` modal from any page).
  - User Profile trigger (avatar + `Manuth Methnidu ▾`) opening dropdown:
    - `Upgrade` (`/settings/billing/choose-plan`)
    - `Settings` (`/settings`)
    - `Help` (`/settings/help`)
    - `Try mobile app`
    - `Log out`

---

## 3. Desktop Screens & Modals

### 3.0 Web Sign-In & Fresh-Account Onboarding (`/sign-in` & `/onboarding`)
- **Splash Loading State:** Full-screen dark charcoal backdrop (`#2e2e2e`) with centered app wordmark/emblem and emerald circular spinner.
- **Sign-In / Sign-Up Gate (`/sign-in?callbackUrl=%2Fdashboard`):**
  - **50/50 Split Two-Column Layout:**
    - **Left Emerald Hero Panel:** Headline *"Your Finances in One Place"*, multi-device laptop+phone preview graphic, subtitle (*"Dive into reports, build budgets, sync with your banks and enjoy automatic categorization."*), `"Learn more about how the app works"` link, app badge, and bottom `"Try our mobile app with more features:"` App Store / Google Play badges + QR modal links (`Show QR code for App Store` / `Google Play`).
    - **Right Black Auth Panel (`#000000`):** Top-right language selector (`English`), centered `"Log In"` heading, three outlined capsule SSO buttons (`Sign in with Google`, `Sign in with Facebook`, `Sign in with Apple`), `"or"` divider, unified `"E-mail"` input (`user@example.com`) + emerald `"Log In"` button, and Terms of Service / Privacy Policy disclaimer.
- **Fresh-Account Onboarding Wizard (`/onboarding`):**
  - Replaces the main navbar with a dedicated **top 3-step horizontal progress stepper**: `1 Select Base currency` — `2 Set up your cash balance` — `3 Success!` (active step: dark circle with green outline `#009360`; completed step: solid green circle with white checkmark connected by green line; pending step: muted `#3b3b3b` circle).
  - **Step 1 — `Select Base currency`:** Centered emerald currency emblem, searchable `Base Currency` combobox (`<CODE> - <Name>`, e.g., `CZK - Czech Republic Koruna`, with green focus border and checkmarked dropdown list), helper note explaining FX conversion base, and green pill `Confirm Currency`.
  - **Step 2 — `Set up your cash balance`:** Prompt *"How much cash do you have in your physical wallet?"*, `Cash Balance` numeric input (`0` placeholder + right-aligned selected currency code suffix), stacked pill buttons: green `Confirm Cash Balance` above dark-gray `Back`.
  - **Step 3 — `Success!`:** Concentric emerald glow checkmark badge, *"Your very first account has been created. Now continue to dashboard and start tracking."*, and green pill `Continue to Dashboard` → routes straight to `/dashboard` with the newly created `Cash` tile (`0.00`), zeroed gauges, empty `Expenses Structure`, `Spending calendar`, and the bottom-right `"Light and dark mode"` toast.

### 3.1 Dashboard (`/dashboard`)
- **Top Account Strip:** Horizontal row of compact account cards (`Cash`, `-LKR 4,000.00`, blue coin icon on `#18272e`) + dashed `+ Add Account` box.
- **Toolbar Row:** Centered `< This month >` period stepper + right-aligned `+ Add Card` outlined/emerald button.
- **Responsive Widget Grid:** Expands to **3 columns at `1440×900`** and collapses cleanly to 1 column at narrower widths (`1024px`). Each card has top-right configure (`⊞`) and delete (`🗑`) icon buttons:
  1. **Dashboard** — 3 horizontal semi-circular gauges (`BALANCE`, `CASH FLOW`, `SPENDING` with compact `-4K`, `-11K` labels).
  2. **Balance Trend** — Period total (`-LKR 4,000.00`), `VS Previous Period` red badge (`-160%`), blue step/area chart (`1 Nov`–`30 Nov`).
  3. **Expenses Structure** — Period total (`-LKR 10.70K`), donut chart (`All categories` center label) + right-aligned legend (`Others`, `Financial expenses`, `Food & Drinks`).
  4. **Spending calendar** *(Web-exclusive widget)* — Monthly grid (`November`, `Su`–`Sa` columns, ISO week numbers `45`–`49` on left) with intensity-shaded red/green day cells and outlined current date (`29`).
- **Toast:** Bottom-right dismissible notice (`Light and dark mode`).

### 3.2 Add Card Modal (from `+ Add Card`)
- Large gallery modal displaying live-styled previews across categories (`Cash Flow`, `Period to Period Comparison`, `Cash Flow Trend`, `Expenses Structure`, `Nature of Spending`, `Last Records`, `Accounts`, `Balance by Currencies`, `Spending by Categories`, `Credit Limits Utilization`).

### 3.3 Global `Add record` Modal (from `+ Record`)
- **2-Column Side-by-Side Modal (eliminates Android's hidden slide-out drawer):**
  - **Left Column (Core Entry):** `Select template` dropdown + `+` button; segmented tabs (`Expense` with red underline, `Income`, `Transfer`); `Amount *` numeric input + currency dropdown (`LKR`); `Account` (`Cash`); `Category *`; `Labels` + `+`; `Date & Time` (`29/11/2026 21:06`); `Create template from this record` checkbox; full-width green `Add record` button + `Add and create another` link.
  - **Right Column (`Other details`):** `Note` (`Describe your record`), `Payer`, `Payment type` (`Cash`), `Payment status` (`Cleared`).

### 3.4 Accounts (`/accounts`) & Account Detail (`/accounts/<id>`)
- **2-Column Layout (`~260px` left sidebar + fluid right list):**
  - Sidebar: `Accounts` title, emerald `+ Add` pill, `Show Archived` switch.
  - Main List: Wide horizontal account rows showing icon, name, type, right-aligned balance, and menu (`≡`).
- **Account Detail:** Back arrow `< Account Detail`, `Edit` link, `Delete` button; account header (`Name`, `Type`); **`Balance`** | **`Records`** tabs; `Today` KPI + `VS Previous Period` pill + full-width Balance area chart.

### 3.5 Records (`/records`)
- **2-Column Master-Filter Layout (`~260px` left filter sidebar + right ledger workspace):**
  - **Left Filter Sidebar:** `Records` header + toggle & `+` buttons; `My filter` saved-filter dropdown + save icon; `Search`; `Sort by` (`Time (newest first)`); `Accounts`; `Categories`; `Labels`; `Currencies`; `Record types`; `Amount range` dual-thumb emerald slider + min/max inputs; `Transfers`; `Record States`; `Payment types`; `Reset Filter` button.
  - **Right Main Area:** `< This month >` stepper; bulk-action bar (`Found 4 records`, `Select all` checkbox, `Edit`, `Export`, `Delete`, `Solve Duplicities`, net total `-LKR 10,700.00`).
  - **Grouped Date Lists:** Date header + daily subtotal (`November 28, 2026` / `-LKR 8,500.00`) above wide single-line transaction rows (checkbox, category icon, title/contact, colored account dot, transfer/debt arrow string, signed amount, time, pending/debt hourglass icon).

### 3.6 Analytics (`/analytics/*`)
- Reuses the exact **`~260px` left filter sidebar** + `< This month >` stepper + **4 horizontal pill sub-tabs**:
  1. **`Incomes & Expenses Report`** (`/analytics/income-expenses`): Two-month comparison table (`November 2026` vs `October 2026`) split into `Total Income` and `Total Expense` with expandable category rows.
  2. **`Balance Trend`** (`/analytics/balance-trend`): Period balance + `%` change + chart + `Accounts` and `Currencies` breakdown cards.
  3. **`Cash flow`** (`/analytics/cash-flow`): Bar + trend overlay chart (`Cash flow`, `Expense`, `Income`) + period summary card.
  4. **`Advanced Charts and Reports`** (`/analytics/advanced`) *(Web-exclusive)*: `My graphs` preset selector + 4 inline query-builder dropdowns (`Type: Balance`, `Graph type: Line Chart`, `Group by: None`, `Granularity: Day`) above the chart canvas.

### 3.7 Investments (`/investments`) & Imports (`/imports`)
- **Investments:** Centered upgrade prompt card (`Upgrade to Premium and Track Your Investment Portfolio`).
- **Imports:** Narrow left `Imports` panel + centered `XLS` empty-state card with `Create account` CTA.

### 3.8 Settings (`/settings/*`)
- **2-Column Layout (`~260px` sidebar grouped into `WALLET` and `GENERAL` + right configuration card):**
  - **WALLET:** `Currencies` (`/settings/currencies`), `Categories` (inline expandable 11-category tree in sidebar; detail view shows `Edit` button + nested subcategories e.g. `Bar, cafe` → `K` with `⋮` menus), `Templates` (`/settings/templates`), `Labels` (`/settings/labels`), `Automatic Rules` (`/settings/automatic-rules`).
  - **GENERAL:**
    - `General` (`/settings`): `Profile` (`First name`, `Last name`, `E-mail`, `Update`), `Website language`, `Appearance` visual selector cards (`Light and dark mode`: Same as browser / Light / Dark; **`Record list density`**: `Low - default` / `Medium` / `High`), `Default interval on Dashboard`, `Number format` / `Hide decimals`, `Auto-logout`, `Remove local data`.
    - `REST API` (`/settings/rest-api`): Personal JWT token management (`Create new token`).
    - `MCP Server` (`/settings/mcp-server`): Hosted MCP endpoint + ChatGPT/Claude OAuth & MCP token integration tabs.
    - `Billing` (`/settings/billing`): `Your Plan` + `Add voucher` + `Receipts` table.
    - `Personal data & privacy` (`/settings/privacy`) & `Help` (`/settings/help`).

---

## 4. Web vs. Mobile Feature Parity & OpenWally Desktop Takeaways

| Capability | Android Mobile | Reference Desktop Web | OpenWally PWA Plan |
|---|---|---|---|
| **Sign-In & First-Run Onboarding** | 6-slide carousel + forced OAuth/Email gate | 50/50 split OAuth/Email gate + 3-step currency/cash stepper | Dual-mode guided onboarding on **both Mobile & Desktop**: **Continue Offline (Local-Only + PIN)** OR **Email + Password Sync** (Profile B server-encrypted vault + normal email reset; zero Drive OAuth; first 10,000 hosted registrations) + Base Currency + Cash Balance wizard. Existing local users can enable sync later with their ledger intact. At capacity, new users continue locally. Receipt photos stay on-device. |
| **Navigation Chrome** | Left Drawer (`15+` items) + Squircle `+` FAB | 6-item Sticky Top Nav + Global `+ Record` CTA | Mobile Drawer/Bottom + Desktop Top Nav/Sidebar hybrid |
| **Dashboard Grid** | Single-column scrollable cards | 3-column responsive card grid + `Spending calendar` | Multi-column desktop grid + `Spending calendar` + `Wallet Dashboard` gauges |
| **Record Creation** | Full-screen Calculator Keypad + `<` slide drawer | 2-column `Add record` modal (Core + `Other details`) | Mobile Calculator Keypad; Desktop 2-column modal (plus optional quick calculator) |
| **Records & Analytics Filtering** | Persistent draggable bottom sheet (`7D`–`1Y`) | Persistent `~260px` left filter sidebar + `Amount range` slider | Bottom sheet on `<768px`, persistent left filter sidebar on desktop |
| **Bulk Actions & Density** | Single-record editing | `Select all`, bulk `Edit`/`Export`/`Delete`, `Solve Duplicities`, `Low`/`Medium`/`High` density | Include bulk actions & density setting on OpenWally desktop |
| **Budgets, Goals, Planned Payments, Debts** | Full dedicated modules | **Absent (HTTP 404)** on web | **Full Phase 1 inclusion** on both mobile & desktop views in OpenWally |
| **Advanced Charts Builder** | Fixed 7-tab charts | `Advanced Charts and Reports` (`Type`/`Graph`/`Group by`/`Granularity`) | Great candidate for OpenWally Analytics (computed locally in Web Worker) |
| **Sync Backend & Persistence** | Proprietary cloud sync + bank sync | Cloud SSR/API (`REST API` / `MCP Server`) | Local-first `IndexedDB` + batched `WSS`/`HTTPS` sync on **Oracle VPS (`2` vCPU / `6 GB` RAM)**; frontend on **Vercel PWA**; `REST API`/`MCP` deferred |
