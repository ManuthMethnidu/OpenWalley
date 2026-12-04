# Reference App Overview, User Flows & Feature Specification

> **Subject:** Studied Personal Finance App (Android Reference)  
> **Evidence Base:** 191 chronological Android screenshots ([SS/001.jpg](../SS/001.jpg)–[SS/191.jpg](../SS/191.jpg)) across settings, dark/light modes, privacy-blur states, first-run onboarding (`185`–`190`), and auth gate (`191`).  
> **Companion Documents:**
> - [PRODUCT.md](../PRODUCT.md) — OpenWally scope, user decisions & architecture summary.
> - [SCREENS_REFERENCE.md](./SCREENS_REFERENCE.md) — Exhaustive screen-by-screen & modal-by-modal catalog.
> - [DESKTOP_WEB_REFERENCE.md](./DESKTOP_WEB_REFERENCE.md) — Studied desktop web layout & OpenWally parity map.
> - [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) — Visual tokens, 3-layer token architecture, typography, layout, and component specs.
> - [SECURITY.md](./SECURITY.md) — Threat model, PIN lock, E2EE/key custody & VPS hardening.
> - [TRD.md](./TRD.md) — Technical Requirements Document for Vercel + Oracle VPS PWA architecture.

---

## 1. Overall Application Identity & Mental Model

**The studied app** is a comprehensive personal finance, cash-flow tracking, budgeting, debt-tracking, and household utility manager centered around **Accounts** and **Records** (income, expenses, and transfers). Beyond core ledger accounting, it bundles long-term planning (**Budgets**, **Goals**, **Planned payments**), personal balance-sheet helpers (**Debts**, **Investments**), everyday shopping utilities (**Shopping lists**, **Warranties**, **Loyalty cards**), multi-currency tools (**Currency rates**, **Currencies**), automation (**Templates**, **Filters**, **Automatic rules**), and a customizable **Home** dashboard paired with a 7-tab **Statistics** suite.

### Core Architectural Principles Observed
1. **Drawer-First Navigation Hub**: A left-hand navigation drawer is the primary router across 15+ top-level modules, expandable sub-menus (`Statistics`, `Others`), quick global toggles (`Dark mode`, `Hide Amounts`), and account/plan status (`Lifetime license` / `Premium`).
2. **Account-Centric Ledger**: Every transaction belongs to an Account (`Cash`, bank-synced accounts, file-import accounts, manual accounts, or investment accounts for `Stocks & ETF` / `Crypto`). Transfers can occur between internal accounts or `...OUTSIDE OF WALLET`.
3. **Dual-Speed Record Entry**:
   - **Calculator Quick-Add** (`+` → `New record`): Color-coded full-screen calculator keypad (`INCOME` / `EXPENSE` / `TRANSFER`) with quick selectors (`Account`, `Category`, `TEMPLATES` strip) and a right-edge pull tab (`<`) revealing full metadata.
   - **Form-Based Detail Editor** (`Record detail`): Standard vertical dark form for editing existing records, changing reconciliation status, splitting records, attaching receipts/places, or generating automatic rules from an existing record.
4. **3-Tier Behavioral Categorization (`Need` / `Want` / `Must`)**: Every category and subcategory carries a `Category nature` (`Must`, `Need`, or `Want`), powering the `The Nature of Spending` analytics card in `Statistics -> Spending`.
5. **Global Timeframe & Filter Persistence**: `Records`, `Statistics`, and `Locations` share a persistent bottom sheet featuring a quick range selector (`7D`, `30D`, `12W`, `6M`, `1Y`) and swipeable date-stepper / custom date range pages plus `Accounts` and `Filter` pickers.

---

## 2. Information Architecture & Global Navigation

```mermaid
flowchart LR
    Drawer["Navigation Drawer"] --> BankSync["Bank Sync"]
    Drawer --> Home["Home (Accounts / Budgets & Goals)"]
    Drawer --> Records["Records"]
    Drawer --> Investments["Investments (New)"]
    Drawer --> Statistics["Statistics (7 Tabs)"]
    Drawer --> Planned["Planned payments"]
    Drawer --> Budgets["Budgets"]
    Drawer --> Debts["Debts"]
    Drawer --> Goals["Goals"]
    Drawer --> Shopping["Shopping lists"]
    Drawer --> Warranties["Warranties"]
    Drawer --> Loyalty["Loyalty cards"]
    Drawer --> Rates["Currency rates"]
    Drawer --> Group["Group sharing"]
    Drawer --> Others["Others"]
    Drawer --> Toggles["Dark mode / Hide Amounts"]
    Drawer --> FooterLinks["Invite friends / Follow us / Help / Settings"]

    Statistics --> S1["Balance"]
    Statistics --> S2["Outlook"]
    Statistics --> S3["Cash-flow"]
    Statistics --> S4["Spending"]
    Statistics --> S5["Credit"]
    Statistics --> S6["Reports"]
    Statistics --> S7["Assets"]

    Others --> O1["Imports"]
    Others --> O2["Exports"]
    Others --> O3["Locations"]

    Home --> AccDetail["Account Detail"]
    Home --> CardPicker["Dashboard Card picker"]
    Home --> CardConfig["Card configuration"]
    Home --> NotifInbox["Notifications Inbox"]
```

### Drawer Structure (Top to Bottom)
1. **Header**: User avatar circle, full name (`Manuth Methnidu`), wallet space subtitle (`My Wallet`).
2. **Primary Section**: `Bank Sync`, `Home` (pill highlight), `Records`, `Investments` (`New` pill badge), `Statistics` (collapsible list of all 7 tabs), `Planned payments`.
3. **Planning & Lifestyle Section**: `Budgets`, `Debts`, `Goals`, `Shopping lists`, `Warranties`, `Loyalty cards`, `Currency rates`, `Group sharing`, `Others` (accordion expanding to `Imports`, `Exports`, `Locations`).
4. **Live Preferences**: `Dark mode` switch, `Hide Amounts` switch.
5. **Utility & Meta**: `Invite friends` (opens `Tell a friend` dialog), `Follow us`, `Help`, `Settings`.
6. **Pinned Footer**: `Active plan` / `Lifetime license` + `Premium` green outlined badge.

---

## 3. Core User Flows

### 3.0 First-Launch Onboarding & Authentication Gate (`SS/185.jpg`–`SS/191.jpg`)

```mermaid
flowchart LR
    Launch["First Launch"] --> S1["1. Your Finances in One Place"]
    S1 --> S2["2. Connect your Bank"]
    S2 --> S3["3. Track your Spending"]
    S3 --> S4["4. Set up your Goals"]
    S4 --> S5["5. Budget your money"]
    S5 --> S6["6. Follow your plan and dreams"]
    S1 & S2 & S3 & S4 & S5 & S6 -->|"Tap 'Start now'"| Auth["Sign in or create a secure account"]
    Auth --> Google["CONNECT WITH GOOGLE"]
    Auth --> Facebook["CONNECT WITH FACEBOOK"]
    Auth --> Email["SIGN IN USING EMAIL"]
```

- **6-Slide Educational Carousel**: Presented in clean light mode (`#FFFFFF`) with organic pastel-sky blob illustrations (`#C5F3FF`), a 6-dot pager, and a persistent **`Start now`** primary pill CTA at the bottom of every slide (allowing users to enter auth from slide 1 or swipe through all 6 value propositions).
- **Authentication Gate**: Features an emerald-green shield+wallet hero banner and three full-width provider pill buttons (`CONNECT WITH GOOGLE`, `CONNECT WITH FACEBOOK`, `SIGN IN USING EMAIL`) above legal consent links (`Terms of Services`, `Privacy Policy`).

---

### 3.1 Quick-Add & Record Lifecycle

```mermaid
flowchart TD
    FAB["Tap + FAB (Home / Records)"] -->|No Templates| Calc["Quick-Add Calculator"]
    FAB -->|Templates Exist| SpeedDial["Speed-Dial: Template Shortcuts | New record"]
    SpeedDial -->|"Template: Reload"| Prefilled["Prefilled Record / Calculator"]
    SpeedDial -->|"New record"| Calc

    Calc -->|Switch Tab| Tabs["INCOME | EXPENSE | TRANSFER"]
    Calc -->|Tap Account| AccPick["Account Picker (Gear -> Accounts settings)"]
    Calc -->|Tap Category| CatPick["Category Picker (Most Frequent + All Categories + Search)"]
    Calc -->|Tap TEMPLATES| TmplPick["Template Picker (Gear -> Templates settings)"]
    Calc -->|Pull Right Tab '<'| Meta["Extended Metadata Form (Note, Labels, Payee, Date, Time, Payment Type, Warranty, Status, Place, Attachments)"]
    Calc -->|Tap ✓| SaveRec["Saved to Account Ledger"]

    SaveRec --> Detail["Record detail (on row tap)"]
    Detail -->|Tap Split Icon| Split["Split record"]
    Detail -->|Tap Create Automatic Rule| AutoRule["New Automatic rule"]
```

- **Expense / Income Mode**: Displays signed amount (`- 0 LKR` or `+ 0 LKR`), `Account`, `Category`, full-width `TEMPLATES` strip, and 4×4 arithmetic calculator (`÷`, `*`, `-`, `+`, `=`, decimal `.`, backspace `⌫`).
- **Transfer Mode**: Replaces `Account` + `Category` with `From account` → `To account` (defaults to `...OUTSIDE OF WALLET`) and a `Target amount ~ LKR 0` conversion preview bar.
- **Record Statuses**: Each record carries a status (`Reconciled`, `Cleared`, `Uncleared`), surfaced as green/neutral pills in `Records` and `Account Detail`.
- **Splits**: `Record detail` top bar includes Delete (`🗑`), Split (`⑂` -> `Split record` screen with `Original record` summary and `Split` action), and Save (`✓`).

---

### 3.2 Account Onboarding & Management Flow

```mermaid
flowchart TD
    Entry["Settings -> Accounts OR Home 'Add account +'"] --> List["Accounts settings (reorderable list)"]
    List -->|Tap Cash| EditAcc["Edit account (+ Connect Google Pay CTA)"]
    List -->|Tap + FAB| ChooseType["Choose an account type"]

    ChooseType --> BankSync["Bank Sync ('How does it work?' link)"]
    ChooseType --> Invest["Investments (4-slide onboarding carousel)"]
    ChooseType --> FileImport["File Import (CSV, Excel, OFX...)"]
    ChooseType --> Manual["Manual Input -> New account"]

    Invest -->|"Create new investment account"| NewInv["New account (Account name, Currency, Asset type: Stocks & ETF / Crypto, Color, Exclude from stats, Archive)"]
    Manual --> NewMan["New account (Account name, Bank account number, Type, Initial value, Currency, Color, Min/Max balance alert toggles)"]
```

- **Account Threshold Alerts**: Accounts support `Minimum balance` (with `Minimum amount`) and `Maximum balance` notification toggles. Triggered alerts appear in the `Notifications` inbox (`Balance below minimum` with dismiss `×`).
- **Inline Balance Adjustment**: Inside `Account Detail`, a pencil button beside today's balance (`-LKR 4,000.00`) lets users adjust balance directly.

---

### 3.3 Debts & Debt-Record Linking Flow

```mermaid
flowchart TD
    Debts["Debts (Active | Closed)"] -->|Tap + FAB| Speed["Speed-Dial: I Lent | I Borrowed"]
    Speed -->|"I Lent"| HaveRec["'Do you already have this debt record in the app?'"]
    Speed -->|"I Borrowed"| DebtType["Choose debt type"]
    DebtType -->|"Simple personal debt (CREATE DEBT)"| HaveRec
    DebtType -->|"Bank loan / Credit card (CREATE DEBT ACCOUNT)"| AccFlow["Account creation flow"]

    HaveRec -->|"Yes, select record"| SelectRec["Select Record (pick existing transaction)"]
    HaveRec -->|"No, skip"| DebtForm["I Lent / I Borrowed Form (Name, Description, Account, Amount, Date, Due date)"]

    Debts -->|Tap active card| DebtRecords["Debt Records (Total + linked records + '+ Add Record')"]
    DebtRecords -->|Overflow ⋮| Actions["Forgive debt | Edit debt | Delete debt"]
    Debts -->|Closed tab| ClosedList["Repaid / Forgiven cards ('Delete debt')"]
```

- Linking a debt automatically formats record notes as `"<Debtor/Lender> -> Me : <Description>"` or `"Me -> <Debtor> : <Description>"` under category `Loan, interests` (or `Lending, renting` for inflows) with `Payee` populated.

---

### 3.4 Budgets & Hierarchical Category Selection

1. **Empty State**: `"Let's bake your Budget!"` → `Create Budget`.
2. **`New budget` Form**:
   - Identity: `Name`, `Period` (e.g., `Monthly`).
   - Target: `Amount` (calculator input) + `Currency`.
   - Scope (`Define Your Budget`): `Categories` (`Select Categories` multi-select tree), `Accounts` (`All` or specific), `Labels` (`+ Add label`).
   - Alerts (`Notifications`): `Trending Over` ("Notify when forecasted spend exceeds the budget"), `Over Budget` ("Notify when amount has exceeded the budget").
3. **Hierarchical Category Tree (`Select Categories`)**:
   - Top `All` master checkbox.
   - Expandable parent categories (`Food & Drinks`, `Shopping`, etc.).
   - Inside each expanded parent: a dedicated `General - <Parent>` checkbox plus every subcategory, and nested user-created sub-subcategories indented beneath their parent (e.g., `Food & Drinks` → `Bar, cafe` → `K`).

---

### 3.5 Planned Payments & Recurrence Engine

1. **Creation (`Add Planned payment`)**:
   - Type segmented switch: `Income` | `Expense`.
   - Core: `Name`, `Category`, `Account`, `Amount`, `Currency`, `Payment Type`, `Payee`.
   - Scheduling: `Frequency` (`One-Time` vs `Recurrent payment`).
     - `One-Time`: `Date` + `Notifications`.
     - `Recurrent payment`: `Start date` + `Notifications` + `Recurrency` (`Set recurrence` modal).
   - `Set recurrence` modal: Period selector (`REPEAT MONTHLY`, etc.), interval (`Every <N> month`), monthly rule radio (`on the same day each month` vs `on every last <Weekday>`), and duration (`Forever`, etc.).
   - Metadata: `Note`, `Labels`.
2. **Management (`Planned payments`)**:
   - Cards display payment name, category badge with circular recurring icon overlay, subcategory, cadence (`Every 1 day`), signed amount, next due label (`Today`), and amber recurring clock badge.
   - Top bar: Search + Sort modal (`By due date - newest`, `By due date - oldest`, `By name - A -> Z`, `By name - Z -> A`).
   - Bottom sheet filter: `All` | `Income` | `Expense` | `Transfer`, `Period`, `Category`, `Planned payments`.

---

### 3.6 Goals Lifecycle

1. **3-Tab Lifecycle (`Goals`)**: `Active` | `Paused` | `Reached`.
2. **Creation (`New goal`)**:
   - Screen 1: `"What are you saving for?"` (`Name` + `Create goal`) + `"Some things people save for:"` 2-column preset icon grid (`NEW VEHICLE`, `NEW HOME`, `HOLIDAY TRIP`, `EDUCATION`, `EMERGENCY FUND`, `HEALTH CARE`, `PARTY`, `KIDS SPOILING`, `CHARITY`).
   - Screen 2: `Name`, `Target amount`, `Saved already`, `Desired date`, `Goal color`, `Icon`, `Note`.
3. **Detail & Progress (`Goal detail`)**:
   - Circular progress ring (`0 %`, `0 / 10,000 LKR`), `Last added Week amount`, `Estimated time to reach goal`.
   - `Add saved amount` CTA opens an inline math keypad (`7–9 ÷`, `4–6 ×`, `1–3 -`, `. 0 = +`, `Clear`, `Cancel`, `Insert`).
   - `Set goal as reached` text action opens an **irreversible** confirmation dialog moving the goal to `Reached`.
   - `Edit goal` top bar includes Pause (`⏸`, moves to `Paused` where it can be deleted), Delete (`🗑`), and Save (`✓`).

---

### 3.7 Shopping Lists, Warranties & Loyalty Cards

- **Shopping Lists**:
  1. Empty state (`"Plan before you shop"`) → `New shopping list` (`Name your list` + `Create list`).
  2. List detail (`<List Name>`): Inline bottom composer (`Item name` | `Price`), checkable items with price and drag reorder handle, and overflow `⋮` menu (`Notifications`, `Rename shopping list`, `Create record` to convert list items into a ledger expense, `Share list`, `Delete list`).
  3. Overview cards show completion ratio (`0/1 items`), estimated total (`LKR 6 Estimate`), and `Share list` action.
- **Warranties**:
  - Searchable list with empty state (`"Keep your warranties in one place"`) and speed-dial `+` FAB offering quick presets (`12 month's warranty`, `24 month's warranty`). Warranties also attach directly on `Record detail` (`Warranty` field).
- **Loyalty Cards**:
  - Searchable card wallet; `+` FAB launches a full-screen **barcode scanner** viewfinder (`Place a barcode inside the viewfinder rectangle to scan it.`) with an `Enter manually` pill CTA.
  - `New Loyalty Card` form (`Card name`, `Card color`, `Card number`, `Note`) dynamically renders a **1D Barcode** for numeric IDs (e.g. `4796033330349`) or a **2D QR Code** for URLs/alphanumeric strings (e.g. `https://atlasworld.atlas.lk/crbooks`).

---

### 3.8 Automation, Filtering, Exports & Multi-Currency

- **Automatic Rules** (`Settings -> Automatic rules` or `Record detail -> Create Automatic Rule`):
  - 3-slide onboarding carousel explaining category/label auto-assignment, transfer matching across bank sides, and creating rules from records.
  - Rule Type Chooser: `Income / Expense` vs `Transfer`.
  - `Income / Expense` Rule: `Name`, `MATCHING CRITERIA` (`Keywords` with info dialog explaining OR logic across bank descriptions, `Type`: `None` / `Income` / `Expenses`), `ACTIONS` (`Category`, `Labels`).
  - `Transfer` Rule: `Name`, `ACCOUNTS` (`From account`, `To account`), `MATCHING CRITERIA` (`Keywords`), `ACTIONS` (`Category`: locked to `Transfer, withdraw`, `Labels`).
- **Saved Filters** (`Settings -> Filters`):
  - Reusable filter presets (`Name`, `Type`: `Both`, `Record confirmation`, `Categories`, `Labels`, `Currencies`, `Payment Type`, `Status`, `Transfers`: `Include`, `Debts`: `Include`, `Text search`) usable across `Statistics` and `Records`.
- **Currencies & Rates**:
  - Base/referential currency (e.g., `LKR`) is locked (`"Cannot modify this currency, because it is referential."`).
  - Additional currencies support manual `Rate` / `Inverse Rate` or `Refresh from server` (`CurrencyLayer` data).
  - `Currency rates` module displays 3 customizable pairs (`LKR/USD`, `LKR/GBP`, `LKR/EUR`), each clickable to open a `Select pair` radio picker.
- **Exports & Locations**:
  - `Exports`: Filters by `Account`, `Type`, `Payment Type`, `From`, `To`, plus `Include account transfers` checkbox, exporting as `PDF` (red), `XLS` (green), or `CSV` (lime).
  - `Locations`: Map view with `Show heatmap` toggle + standard bottom timeframe sheet (`7D`–`1Y`) plotting geo-tagged places.

---

## 4. Complete Feature & Data Domain Model

```mermaid
erDiagram
    USER ||--o{ ACCOUNT : owns
    USER ||--o{ CATEGORY : customizes
    USER ||--o{ LABEL : defines
    USER ||--o{ TEMPLATE : saves
    USER ||--o{ FILTER : saves
    USER ||--o{ AUTOMATIC_RULE : configures
    USER ||--o{ CURRENCY : tracks
    USER ||--o{ BUDGET : sets
    USER ||--o{ GOAL : saves_for
    USER ||--o{ DEBT : tracks
    USER ||--o{ PLANNED_PAYMENT : schedules
    USER ||--o{ SHOPPING_LIST : plans
    USER ||--o{ LOYALTY_CARD : stores
    USER ||--o{ WARRANTY : stores

    ACCOUNT ||--o{ RECORD : contains
    CATEGORY ||--o{ CATEGORY : subcategories
    CATEGORY ||--o{ RECORD : classifies
    RECORD }o--o{ LABEL : tagged_with
    RECORD }o--o| WARRANTY : attaches
    DEBT ||--o{ RECORD : links
    SHOPPING_LIST ||--o{ SHOPPING_ITEM : contains
    SHOPPING_LIST ||--o| RECORD : converts_to
```

### Key Entity Summary
| Entity | Core Fields Observed |
|---|---|
| **User Profile** | `First name`, `Last name`, `Email` (read-only), avatar, `Active plan` (`Lifetime license` / `Premium`), marketing opt-in |
| **Account** | `Account name`, `Account kind` (`Bank Sync`, `Investments`, `File Import`, `Manual Input`), `Asset type` (`Stocks & ETF`, `Crypto`), `Bank account number`, `Type`, `Initial value`, `Currency`, `Color`, `Minimum balance` + threshold, `Maximum balance` + threshold, `Exclude from stats`, `Archive`, Google Pay link |
| **Record** | `Type` (`Income`, `Expense`, `Transfer`), `Category`, `Account` (or `From` → `To`), `Amount`, `Currency`, `Date`, `Time`, `Note`, `Labels[]`, `Payee`, `Payment Type`, `Warranty`, `Status` (`Reconciled`, `Cleared`, `Uncleared`), `Place`, `Attachments[]` (receipts), split links |
| **Category** | `Name`, `Icon`, `Color`, `Category nature` (`Must`, `Need`, `Want`), `Show` visibility flag, `parentCategoryId` (supports multi-level custom subcategories) |
| **Label** | `Name`, `Color`, `Auto assign to new records`, `Archive`, display order |
| **Template** | `Name`, `Amount`, `Account`, `Category`, `Payment Type`, `Labels[]`, `Note`, `Payee`, `Type`, `Place`, display order |
| **Filter** | `Name`, `Type`, `Record confirmation`, `Categories[]`, `Labels[]`, `Currencies[]`, `Payment Type`, `Status`, `Transfers`, `Debts`, `Text search` |
| **Automatic Rule** | `RuleType` (`Income / Expense`, `Transfer`), `Name`, `From account`, `To account`, `Keywords[]` (OR match), `RecordType`, `Category`, `Labels[]` |
| **Budget** | `Name`, `Period`, `Amount`, `Currency`, `Categories[]`, `Accounts[]`, `Labels[]`, `Trending Over` alert, `Over Budget` alert |
| **Planned Payment** | `Type` (`Income`, `Expense`), `Name`, `Category`, `Account`, `Amount`, `Currency`, `Payment Type`, `Payee`, `Frequency` (`One-Time`, `Recurrent`), `Date`/`Start date`, `Notifications`, `Recurrency` rule, `Note`, `Labels[]` |
| **Goal** | `Name`, `Target amount`, `Saved already`, `Desired date`, `Color`, `Icon`, `Note`, `State` (`Active`, `Paused`, `Reached`) |
| **Debt** | `Direction` (`I Lent`, `I Borrowed`), `Name`, `Description`, `Account`, `Amount`, `Date`, `Due date`, `State` (`Active`, `Repaid`, `Forgiven`), linked `Records[]` |
| **Shopping List & Item** | List: `Name`, `Notifications`, `Items[]`; Item: `Name`, `Price`, `Checked`, display order |
| **Loyalty Card** | `Card name`, `Card color`, `Card number` (1D barcode or 2D QR payload), `Note` |
| **Warranty** | Preset/custom duration (`12 month's warranty`, `24 month's warranty`), linked to records |
| **Currency** | `Code`, `Name`, `Symbol`, `Rate`, `Inverse Rate`, `isReferential` |

---

## 5. Complete Default Category & Subcategory Taxonomy

Observed across `Settings -> Categories` (`15:40`–`15:42`) and `Statistics -> Reports`:

| # | Parent Category | Badge Hex | Default Nature | Built-in Subcategories Observed |
|---|---|---|---|---|
| 1 | **Food & Drinks** | `#FF3D00` | `Need` | `Bar, cafe` (`Want`, user added nested `K` under it), `Groceries` (`Need`), `Restaurant, fast-food` (`Want`) |
| 2 | **Shopping** | `#4FC2F8` | `Want` | `Clothes & shoes`, `Drug-store, chemist`, `Electronics, accessories`, `Free time`, `Gifts, joy`, `Health and beauty`, `Home, garden`, `Jewels, accessories`, `Kids`, `Pets, animals`, `Stationery, tools` |
| 3 | **Housing** | `#FFA827` | `Must` | `Energy, utilities`, `Maintenance, repairs`, `Mortgage`, `Property insurance`, `Rent`, `Services` |
| 4 | **Transportation** | `#78909C` | `Need` | `Business trips`, `Long distance`, `Public transport`, `Taxi` |
| 5 | **Vehicle** | `#AA00FF` | `Need` | `Fuel`, `Leasing`, `Parking`, `Rentals`, `Vehicle insurance`, `Vehicle maintenance` |
| 6 | **Life & Entertainment** | `#64DD16` | `Want` | `Active sport, fitness`, `Alcohol, tobacco`, `Books, audio, subscriptions`, `Charity, gifts`, `Culture, sport events`, `Education, development`, `Health care, doctor`, `Hobbies`, `Holiday, trips, hotels`, `Life events`, `Lottery, gambling`, `TV, Streaming`, `Wellness, beauty` |
| 7 | **Communication, PC** | `#536DFE` | `Need` | `Internet`, `Phone, cell phone`, `Postal services`, `Software, apps, games` |
| 8 | **Financial expenses** | `#01BFA5` | `Must` | `Advisory`, `Charges, Fees`, `Child Support`, `Fines`, `Insurances`, `Loan, interests`, `Taxes` |
| 9 | **Investments** | `#FF4181` | `Want` | `Collections`, `Financial investments`, `Realty`, `Savings`, `Vehicles, chattels` |
| 10 | **Income** | `#FAC02E` | `Want` | `Checks, coupons`, `Child Support`, `Dues & grants`, `Gifts`, `Interests, dividends`, `Lending, renting`, `Lottery, gambling`, `Refunds (tax, purchase)`, `Rental income`, `Sale`, `Wage, invoices` |
| 11 | **Others** | `#9E9E9E` | `Want` | `Miscellaneous` (shown with custom child count `(2)`: `Astro gaming cafe`, `Playdium`) |

*(Note: In `Reports -> Income & Expenses Book`, synthetic fallback rows `Unknown Income`, `Custom`, and `Unknown Expense` also appear alongside the 11 parent categories, and `Select Categories` in Budgets prepends a `General - <Parent>` selectable entry inside every expanded parent.)*

---

## 6. Observed UX Patterns, Edge Cases & Quirks in Reference App

1. **Integer Overflow Bug on Home Gauge (`Wallet Dashboard`)**: In the Home dashboard gauges, the `DEBT` mini-gauge displays `2147483...` (32-bit `INT_MAX` `2147483647` artifact when debt ratio/limit is unbounded or zero-divided).
2. **Irreversible Goal Completion**: `Set goal as reached` displays an explicit warning: *"You can't move back to active goals."* Meanwhile, pausing a goal moves it to `Paused` *"where you will be able to delete it."*
3. **Referential Currency Protection**: Tapping the base currency (`LKR`) triggers a bottom toast: `"Cannot modify this currency, because it is referential."`
4. **Adaptive Barcode/QR Rendering**: `New Loyalty Card` inspects the `Card number` string—rendering a 1D barcode for numeric codes and a 2D QR matrix for URLs.
5. **Hide Amounts Privacy Blur**: Toggling `Hide Amounts` in the drawer blurs monetary figures and percentage deltas on the `Home` screen in real time without hiding category/account labels or chart geometry.
6. **Synthetic Previews in Dashboard Card Picker**: `Dashboard Card picker` shows a persistent snackbar `"Data shown here are only randomly generated."` while previewing addable widget cards.
7. **In-App Typos / Copy Quirks Observed**: `"12 month's warranty"` / `"24 month's warranty"`, `"Terms of Services"`, `"It will moved to Reached module"`, `"Last added Week amount"`.
