# Screen-by-Screen & Modal Reference

> **Subject:** Studied Personal Finance App (Android Reference)  
> **Coverage:** Every screen, tab, drawer, bottom sheet, and dialog observed across all 191 chronological screenshots ([SS/001.jpg](../SS/001.jpg)–[SS/191.jpg](../SS/191.jpg), with first-launch onboarding & auth gate at `185`–`191`).

> **OpenWally Companion Specs:** [PRODUCT.md](../PRODUCT.md) · [DESKTOP_WEB_REFERENCE.md](./DESKTOP_WEB_REFERENCE.md) · [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) · [SECURITY.md](./SECURITY.md) · [TRD.md](./TRD.md)

---

## Table of Contents
0. [First-Launch Onboarding & Auth Gate](#0-first-launch-onboarding--auth-gate)
1. [Global Shell & Navigation Chrome](#1-global-shell--navigation-chrome)
2. [Home Dashboard & Personalization](#2-home-dashboard--personalization)
3. [Records & Quick-Add Calculator](#3-records--quick-add-calculator)
4. [Statistics (7-Tab Analytics Suite)](#4-statistics-7-tab-analytics-suite)
5. [Accounts, Investments & Imports](#5-accounts-investments--imports)
6. [Budgets](#6-budgets)
7. [Planned Payments](#7-planned-payments)
8. [Goals](#8-goals)
9. [Debts](#9-debts)
10. [Shopping Lists, Warranties & Loyalty Cards](#10-shopping-lists-warranties--loyalty-cards)
11. [Currency Rates, Locations, Exports & Group Sharing](#11-currency-rates-locations-exports--group-sharing)
12. [Settings Ecosystem](#12-settings-ecosystem)

---

## 0. First-Launch Onboarding & Auth Gate

### 0.1 First-Run Onboarding Carousel (6 Slides, `SS/185.jpg`–`SS/190.jpg`)
- **Presentation:** Full-screen pure white (`#FFFFFF`) light canvas, centered pastel-sky blob illustration (`#C5F3FF`), bold black headline, muted slate subtitle, 6-dot horizontal pager (`1–6`), and a persistent centered **`Start now`** blue pill CTA (`#0077FC`).
- **Slide Sequence:**
  1. **"Your Finances in One Place"** — 4-quadrant asset grid (bank card, cash stack, vault, Bitcoin coin) — *"Get the big picture on all your money. Connect your bank, track cash, or import data."*
  2. **"Connect your Bank"** — bank building linked by dashed lines to green app emblem — *"Connect all your accounts from any bank. Add savings, credit cards, PayPal and more."*
  3. **"Track your Spending"** — 3 expense progress bars (`Food -100`, `House -50`, `Auto -30`) + floating green pencil badge — *"Track and analyse spending immediately and automatically through our bank connection."*
  4. **"Set up your Goals"** — ascending green bars with upward arrow and orange summit flag — *"Track and follow what matters to you. Save for important things."*
  5. **"Budget your money"** — 3-segment donut chart around stacked gold coins — *"Build healthy financial habits. Control unnecessary expenses."*
  6. **"Follow your plan and dreams"** — checklist card with 3 green checkmarks and winged `$` badge — *"Build your financial life. Make the right financial decisions. See only what is important for you."*

### 0.2 Sign-In / Account Creation Gate (`SS/191.jpg`)
- **Entry:** Tapping **`Start now`** on any onboarding slide.
- **Top Hero Banner:** Full-bleed emerald gradient (`#3EDB74` → `#20CB85`) occupying the upper ~22% of the viewport, featuring a centered white shield enclosing the green-and-white app icon with orange clasp.
- **Body (`#FFFFFF`):**
  - Centered prompt: *"Sign in or create a secure account."*
  - Three stacked full-width pill buttons, each with a left circular white badge containing the provider icon:
    1. **`CONNECT WITH GOOGLE`** (`#4087F3` fill, multicolor Google `G` icon)
    2. **`CONNECT WITH FACEBOOK`** (`#177AF2` fill, Facebook `f` icon)
    3. **`SIGN IN USING EMAIL`** (`#20CB85` fill, emerald envelope icon)
  - Centered legal disclaimer footer with underlined blue links to `Terms of Services` and `Privacy Policy`.

---

## 1. Global Shell & Navigation Chrome

### 1.1 Navigation Drawer (`15:47`, `15:54`, `15:59`)
- **Trigger:** Hamburger icon (`☰`) on top-level screens (`Home`, `Records`, `Statistics`, `Planned payments`, `Debts`, `Goals`, `Shopping lists`, `Warranties`, `Loyalty cards`, `Currency rates`, `Group sharing`, `Imports`, `Exports`, `Locations`).
- **Header:**
  - Circular avatar placeholder (blue tint in dark mode, green/blue in light mode).
  - User Display Name (`Manuth Methnidu`) and Space Subtitle (`My Wallet`).
  - Light Mode uses an emerald-green (`#01AA71`) full-bleed header banner; Dark Mode uses `#1E1E1E`/`#121212` surface.
- **Scrollable Menu Items:**
  - `Bank Sync` (bank+sync icon)
  - `Home` (home icon; active row gets rounded pill highlight)
  - `Records` (list icon)
  - `Investments` (wallet icon + right-aligned `New` blue pill badge)
  - `Statistics` (line-chart icon + chevron; expands inline to 7 sub-items: `Balance`, `Outlook`, `Cash-flow`, `Spending`, `Credit`, `Reports`, `Assets`)
  - `Planned payments` (clock-arrow icon)
  - *Divider*
  - `Budgets`, `Debts`, `Goals`, `Shopping lists`, `Warranties`, `Loyalty cards`, `Currency rates`, `Group sharing`
  - `Others` (ellipsis icon + chevron; expands inline to `Imports`, `Exports`, `Locations`)
  - *Divider*
  - `Dark mode` (live toggle switch)
  - `Hide Amounts` (live toggle switch)
  - *Divider*
  - `Invite friends`, `Follow us`, `Help`, `Settings`
- **Pinned Footer:** `Active plan` / `Lifetime license` (red/coral label) + `Premium` green-outlined badge on right.

### 1.2 Notifications Inbox (`15:57`)
- **Entry:** Top-right bell icon (`🔔`, shows red unread dot on `Home`).
- **Top Bar:** Back arrow, `Notifications`, right Settings gear icon (routes to Notification Settings).
- **Body:** Dismissible alert cards (`Balance below minimum` — *"Your balance on Cash dropped below the minimum threshold."*, timestamp `Yesterday`, `×` dismiss icon).

### 1.3 Tell a Friend Dialog (`15:47`)
- **Entry:** Drawer → `Invite friends`.
- **Modal:** Centered rounded card (`Tell a friend` — *"Enjoying the app? Invite a friend to use the best finance app!"*) with right-aligned `Invite` action text button.

### 1.4 Follow Us (`15:59`)
- **Entry:** Drawer → `Follow us`.
- **Layout:** 2×2 grid of rounded cards: `Facebook` (`join our community`), `Instagram` (`get inspired`), `LinkedIn` (`work with us`), `Twitter` (`stay in touch`).

---

## 2. Home Dashboard & Personalization

### 2.1 Home — `Accounts` Tab (`15:47`, `15:57`, `15:58`, `15:59`)
- **Top Bar:** `☰`, `Home`, Bell icon (`🔔`).
- **Tab Bar:** `Accounts` (active indicator) | `Budgets & Goals`.
- **Accounts Strip:**
  - Header: `My Accounts in Wallet` + circular `>` button (opens `Accounts settings`).
  - Horizontal 2-column row/carousel: Active account tile (`Cash`, coin-stack icon, `-LKR 4,000.00` in `#039BE6`) + outlined `Add account +` tile.
  - Secondary row buttons: `Account Detail` (outlined pill) and `Records` (outlined pill with list icon).
- **Quick Analytics Shortcut Chips:** Horizontal scrollable pill strip (`Balance`, `Spending`, `Debts`, `Imports` icon chip, etc.).
- **Customizable Dashboard Cards Stack:**
  1. **Expenses structure**: Card title + `⋮` config icon, `THIS MONTH` (`LKR 10,700.00`) vs `vs past period to date` (`--- %`), `Go deeper` pill, interactive donut chart (`Others LKR 4,500`, `--- %`), colored legend dots (`Others`, `Financial expenses`, `Food & Drinks`), bottom `Show more` link.
  2. **Last records overview**: `LAST 30 DAYS` + 4 recent transaction rows + `Show more`.
  3. **Actual Balance**: `TODAY` (`-LKR 4,000.00`) + `vs past period` (`-160%`) + `Show more`.
  4. **Wallet Dashboard**: *"Past 30 days performance, and outlook for next 7 days."* + banner `"Showing all amounts in base currency."` + 2 large radial gauges (`BALANCE -4,000`, `CASH-FLOW -10,700`) + 4 small radial gauges (`OUTLOOK -2,254`, `SPENDING -10,700`, `CREDIT 0%`, `DEBT ...`) + `Statistics` link.
- **Footer CTA:** Full-width outlined card button `Add more cards`.
- **FAB:** Bottom-right squircle `+` button.
- **Hide Amounts State (`15:59`):** Blurs balance figures on the account tile, card totals, and comparison percentages across the screen.
- **Light Mode State (`15:59`):** Emerald green (`#01AA71`) top bar and tab bar; `#FFFFFF` cards on `#F2F2F2` background; `#0076FE` accents and FAB.

### 2.2 Home — `Budgets & Goals` Tab (`15:57`)
- **Budget Prompt Card:** Pink circular money-bag illustration + `"Let's bake your Budget!"` + `"Create your first budget and stay on track with your money."` + tonal pill CTA `Create budget`.
- **Goals Card:** `Goals` / `"How much I already saved?"` + goal rows (`Emergency fund`, red vault icon, `LKR 0`, `0 %`, progress bar, `>` detail button) + `Show more` pill CTA.

### 2.3 Account Detail (`15:58`)
- **Entry:** `Home` → `Account Detail` button.
- **Top Bar:** Back arrow, `Account Detail`, top-right Edit pencil (opens `Edit account`).
- **Summary & Chart:** Account icon (`Cash`), subtitle (`Cash`), `TODAY -LKR 4,000.00` + inline balance-adjustment pencil button, `Last 30 days -160%`, 30-day area line chart with red dashed `LKR 0` baseline.
- **Lower Section:** `Last records overview` ("What was the last transactions I made?") + transaction rows + bottom-right `+` FAB.

### 2.4 Card Configuration Modal (`15:58`)
- **Entry:** `⋮` on any Home dashboard card.
- **Fields:** `Select period` dropdown (`Today`, `This week`, `This month`, `This year`, `7 days`, `30 days`, `12 week`, `6 month`, `1 year`, `5 years`), `Filter` dropdown (`None` or saved filters).
- **Tip Banner:** `"TIP: Long touch on a Card to change the position."`
- **Actions:** Vertical/right-aligned `Save`, `Cancel`, `Remove card`.

### 2.5 Dashboard Card Picker (`15:58`)
- **Entry:** `Home` → `Add more cards`.
- **Top Bar:** `×`, `Dashboard Card picker`.
- **Category Tabs:** `Balance`, `Outlook`, `Cash-flow`, `Spending`, `Credit`.
- **Body:** Interactive preview cards (`Actual Balance`, `Balance Trend`, `Cash Flow`, `Period to Period Comparison`, etc.) each paired with an `Add card to Dashboard` pill button. Persistent snackbar warns: `"Data shown here are only randomly generated."`

---

## 3. Records & Quick-Add Calculator

### 3.1 Records List (`15:56`–`15:57`)
- **Top Bar:** `☰`, `Records`, Search icon (`🔍`), Overflow (`⋮`: `Show balance in every record` checkbox, `Show planned payments` checkbox).
- **Search State (`Search in records`):** Replaces top title with inline text input and keyboard; filters rows in real time.
- **Period Header:** Active range label (`LAST 7 DAYS`, `LAST 1 YEAR`) + net sum (`Σ -LKR 8,500.00`, `Σ -LKR 35,100.00`).
- **Grouped Transaction Feed:**
  - Group headers show date bucket (`YESTERDAY`, `NOV 2026`, `AUG 2026`), running `Balance`, and group `Σ` sum.
  - Each row shows: circular category icon with bottom-right green check badge, category/subcategory title, account name (`Cash`), optional italic note/payee string (`"Vihini New -> Me : Games - Vihini New"`), right-aligned signed amount (`-LKR 2,000.00`), short date (`Yesterday`, `20 Nov`), and status badge (`Uncleared`, `Reconciled`).
- **Bottom Filter Sheet:** Collapsed bar shows `7D | 30D | 12W | 6M | 1Y` selector; drags up for account/saved-filter refinements.
- **FAB & Speed-Dial:** Tapping `+` reveals `Template: <Name>` pill shortcuts (e.g., `Template: Reload`) above `New record`.

### 3.2 Quick-Add Calculator (`15:57`)
- **Header (`#017CB7` / `#0188DA`):** `×` close, `✓` confirm, 3-tab strip `INCOME` | `EXPENSE` | `TRANSFER`.
- **Amount Canvas (`#0188DA`):** Left sign (`-` for Expense, `+` for Income, none for Transfer), large white numeric display (`0`), currency label (`LKR`), and right-edge white curved `<` pull tab.
- **Context Selectors Bar:**
  - For `INCOME` / `EXPENSE`: 2-column selector (`Account`: `CASH`, `Category`: `OTHERS`) + full-width `TEMPLATES` bar below.
  - For `TRANSFER`: `From account` (`CASH`) `->` `To account` (`...OUTSIDE OF WALLET`) + full-width light bar `Target amount ~ LKR 0`.
- **Keypad:** Dark 4×4 numeric & arithmetic pad (`7 8 9 ÷`, `4 5 6 *`, `1 2 3 -`, `. 0 ⌫ + =`).

### 3.3 Quick-Add Sub-Pickers & Metadata Slide Sheet (`15:57`)
- **`Account` Picker:** Blue header with Back & Settings gear (`Accounts settings`), account rows, bottom `+` FAB.
- **`Category` Picker (`15:45`, `15:57`):** Top bar with Search & Settings gear (`Edit category`), `MOST FREQUENT` 4-item paginated grid (`Restaurant, fast-food`, `TV, Streaming`, `Loan, interests`, `Lending, renting`), and `ALL CATEGORIES` list below.
- **`Template` Picker:** Blue header with Back & Settings gear (`Templates`), template rows (`Reload`), bottom `+` FAB.
- **Right-Tab Metadata Sheet (`LKR 0`):** Blue header (`←`, `LKR 0`, `✓`), fields: `Note` (`Description`), `Labels` (`+ Add label`), `Payee`, `Date`, `Time`, `Payment Type` (`Cash`), `Warranty` (`None`), `Status` (`Cleared`), `Place` (`+ Add place`), `Attachments` (`+ Add receipt`).

### 3.4 Record Detail & Split Record (`15:52`)
- **Top Bar:** `×`, `Record detail`, Delete (`🗑`), Split (`⑂`), Save (`✓`).
- **Segmented Control:** `Income` | `Expense` | `Transfer`.
- **Primary Section:** `Category`, `Account`, `Amount` (dropdown/calc), `Currency`, `Date`, `Time`.
- **`MORE DETAILS`:** `Note`, `Labels` (`+ Add label`), `Payee`, `Payment Type`, `Warranty`, `Status` dropdown (`Reconciled`, `Cleared`, `Uncleared`), `Place` (`+ Add place`), `Attachments` (`+ Add receipt`).
- **`ACTIONS`:** `Create Automatic Rule` link.
- **`Split record` Screen:** Top bar (`×`, `Split record`, `✓`), `Original record` summary card (category badge, title, note/payee, signed amount), and outlined `Split` pill button.

---

## 4. Statistics (7-Tab Analytics Suite)

All 7 tabs live under `Statistics` (`☰`, `Statistics`, scrollable top tabs) and share the **3-page persistent bottom filter sheet**:
- **Bottom Sheet Header Pages:**
  1. Quick Range Pills: `7D` | `30D` | `12W` | `6M` | `1Y`.
  2. Period Stepper: `<` | `23 Nov — Today ▼` (`Today`, `This week`, `This month`, `This year`) | `>`.
  3. Custom Date Range: `22/11/2026` | `—` | `Today`.
- **Expanded Sheet Body:** `Accounts` dropdown + gear icon, `Filter` dropdown + gear icon, `Instant filter` action link.

| Tab | Cards & Visualizations Observed |
|---|---|
| **1. Balance** (`15:54`–`15:55`) | • **Balance Trend** (*"Do I have more money than before?"*): Current value, `vs past period` % badge, smooth blue area chart.<br>• **Balance by Accounts** (*"In which accounts do I have most of my money?"*): Total, `NEGATIVE BALANCE` / positive breakdown bars (`Cash`).<br>• **Balance by Currencies** (*"How much do I have in foreign currencies?"*): Stacked proportion bar + currency legend. |
| **2. Outlook** (`15:55`) | • **Planned Payments by Category** (*"What are my top bills / payments in the next period?"*): `NEXT 1 YEAR` total + horizontal category bars.<br>• **Planned Payments Timeline** (*"When and how much do I have to pay in the next period?"*): Monthly stacked bars (`Nov 2026`–`Nov 2027`).<br>• **Balance Forecast** (*"Will I have enough money to pay my bills?"*): Waterfall bar chart (`Starting balance`, `Planned payments`, `Expected Spending`, `Expected Income`, `Ending Balance` with `Negative`/`Positive`/`Forecast` legend). |
| **3. Cash-flow** (`15:55`) | • **Cash Flow** (*"Am I spending less than I make?"*): Net delta, `Income` green bar, `Expenses` red bar.<br>• **Cash Flow Trend** (*"In which periods was I saving more or less money?"*): `Trend` vs `Cumulative` segmented switch; dual-axis monthly green/red bars + white cash-flow line.<br>• **Period to Period Comparison** (*"How am I doing versus the previous period, and the same period from last year?"*): `Cash flow` / `Expenses` / `Income` toggle; cumulative area lines (`Current period`, `Previous period`, `Same period last year`). |
| **4. Spending** (`15:55`–`15:56`) | • **Spending by Categories or Labels** (*"Where does my money go?"*): `Categories` / `Labels` toggle, `Go deeper` button, interactive donut chart + legend, monthly `TREND` bar chart, `TOP 5 EXPENSES` record list + `SHOW MORE`.<br>• **The Nature of Spending** (*"How much must I pay, need to pay, or I just want to spend?"*): `All` / `Must` / `Need` / `Want` filter pills, color-coded monthly stacked bars (`Must` red, `Need` amber, `Want` green), `TOP CATEGORIES` horizontal bars. |
| **5. Credit** (`15:56`) | • **Credit Limits Utilization** (*"What % of all my credit limits am I using as of today?"*): Donut % ring, `Credit Balance`, `Total Credit Limit`.<br>• **Utilization by Credit Cards / Overdrafts**: Legend (`Average`, `Max`).<br>• **Debt to Income Ratio** (*"What % of my gross income goes to paying off my recurring debts?"*): Donut % (`28%`), `Total debts`, `Total income`.<br>• **Recurring Debts**: Bars for `Loan, interests`, `Leasing`, `Mortgage`. |
| **6. Reports** (`15:56`) | • **Cash Flow Table** (*"Am I spending too much?"*): Matrix comparing `Income` vs `Expenses` across `Count`, `Average (Day)`, `Average (Record)`, `Total`, and net `Cash flow`.<br>• **Income & Expenses Book in LKR** (*"Want to see where your money goes?"*): Net + `% vs past period`, grouped ledger rows for `Income`, `Unknown Income`, and `Expenses` (all 11 parent categories + `Custom` + `Unknown Expense`). |
| **7. Assets** (`15:56`) | • **Financial Assets** (*"What percentage of my financial assets are invested?"*): Donut % (`0%`), `Total financial assets`, `Investments`, `INVESTMENTS` list (`No accounts found`), `OTHER FINANCIAL ASSETS` list with red/green `%` delta pills. |

*(Every Statistics card features a top-right share icon.)*

---

## 5. Accounts, Investments & Imports

### 5.1 Accounts Settings (`15:40`, `15:58`)
- **Top Bar:** Back arrow, `Accounts settings`.
- **Body:** Reorderable list of accounts (`Cash` icon badge, name, type subtitle, right `≡` drag handle).
- **FAB:** Bottom-right `+` opens `Choose an account type`.

### 5.2 Choose an Account Type (`15:40`)
- **Top Bar:** `×`, `Choose an account type`.
- **4 Option Cards (text left, large blue illustration right):**
  1. `Bank Sync` — automatic bank connection + `"How does it work?"` link.
  2. `Investments` — stocks, ETFs, crypto with automatic daily valuation.
  3. `File Import` — CSV, Excel, OFX via email or file.
  4. `Manual Input` — manual balance/transactions, linkable to bank later.

### 5.3 Investments Onboarding Carousel (`15:42`)
- **4-Slide Pager (`Create new investment account` persistent bottom pill CTA):**
  1. *"Create your investment accounts"* (HSBC/JPMorgan/Santander → Stocks & ETF transfer graphic).
  2. *"Get up-to-date balance of your invested money"* (AAPL/TSLA/CSCO holdings preview).
  3. *"Track dividends and fees"* (callout bubbles: `-€2,5 fee`, `+€30 dividend`).
  4. *"Get insights into your investments"* (multi-color shares donut chart).

### 5.4 New Account — Investment (`15:42`–`15:43`)
- **Fields:** `Account name`, `Currency` (`LKR`), `Asset type` dropdown (`Stocks & ETF`, `Crypto`), `Color` bar picker, `Exclude from stats` switch, `Archive` switch, top-right `✓`.

### 5.5 New Account — Manual Input & Edit Account (`15:42`, `15:43`)
- **Fields:** `Account name`, `Bank account number`, `Type` (`Select an account type`), `Initial value` (`0`, appears in creation), `Currency` (`LKR`), `Color`, `Minimum balance` toggle + `Minimum amount` (`0.00`), `Maximum balance` toggle.
- **Edit Mode Extras:** Top-bar Trash (`🗑`) + Checkmark (`✓`), plus full-width bottom pill CTA `Connect Google Pay`.

### 5.6 Imports (`15:47`)
- **Entry:** Drawer → `Others` → `Imports`.
- **Empty State:** `Other general accounts` label + full-width `Create new account` pill button.

---

## 6. Budgets

### 6.1 Budgets Empty State (`15:53`)
- **Top Bar:** Back arrow, `Budgets`.
- **Body:** White-circle money-bag icon, `"Let's bake your Budget!"`, subtitle, bottom full-width pill CTA `Create Budget`.

### 6.2 New Budget (`15:53`)
- **Top Bar:** `×`, `New budget`, `✓`.
- **Sections:**
  - Identity: `Name`, `Period` (`Monthly`).
  - `Set budget`: `Amount` (`0` calculator trigger) + `Currency` (`LKR`).
  - `Define Your Budget`: `Categories` (`Select Categories`), `Accounts` (`All`), `Labels` (`+ Add label`).
  - `Notifications`: `Trending Over` toggle, `Over Budget` toggle.

### 6.3 Select Categories (`15:53`)
- **Top Bar:** Back arrow, `Select Categories`, `✓`.
- **List:** Top `All` checkbox row, `SELECT CATEGORIES` section with expandable parent rows (`Food & Drinks ⌄`, `Shopping ⌄`), `General - <Parent>` rows, subcategories, and indented nested subcategories (`Bar, cafe` → `K`).

---

## 7. Planned Payments

### 7.1 Planned Payments List & Empty State (`15:53`–`15:54`)
- **Empty State:** Clock-arrow badge, `"Planned payments"`, `"Start with (+) to create first one."`, `+` FAB.
- **Populated State:** Top bar adds Search (`🔍`) & Sort (`⇅`). Card shows payment title (`Ff`), category badge with recurring overlay, subcategory (`Bar, cafe`), cadence (`Every 1 day`), signed amount (`-LKR 322.00`), due date (`Today`), amber clock icon. Snackbar `"Planned payment created successfully."` on save.
- **Bottom Filter Sheet:** Segmented type tabs (`All` | `Income` | `Expense` | `Transfer`), `Period`, `Category` (with `×` clear), `Planned payments`.
- **Sorting Modal:** Radio options `By due date - newest`, `By due date - oldest`, `By name - A -> Z`, `By name - Z -> A` + `Cancel` / `Default`.

### 7.2 Add Planned Payment & Set Recurrence (`15:53`–`15:54`)
- **Top Bar:** `×`, `Add Planned payment`, `✓`.
- **Type Toggle:** `Income` | `Expense`.
- **Fields:** `Name`, `Category`, `Account`, `Amount` + `Currency`, `Payment Type`, `Payee`, `Frequency` (`One-Time` vs `Recurrent payment`), `Date` / `Start date`, `Notifications` (`None`), `Recurrency` (`Set recurrence`, shown when Recurrent), `Note`, `Labels` (`+ Add label`).
- **`Set recurrence` Dialog:** Period dropdown (`REPEAT MONTHLY`), `Every [1] month`, radio choices (`on the same day each month` vs `on every last Tuesday`), duration dropdown (`Forever`), `CANCEL` / `OK`.

---

## 8. Goals

### 8.1 Goals List (`15:50`–`15:51`)
- **Top Bar:** `☰`, `Goals`, tabs `Active` | `Paused` | `Reached`, `+` FAB.
- **Active Card:** Circular icon (`Emergency fund`), `No target date` (or target date), progress bar, `Saved: LKR 0` (green) vs `Goal: LKR 10,000.00`.
- **Empty State (`Paused` / `Reached`):** Mountain-flag circle illustration + `"Save for your goals"`.

### 8.2 Goal Detail & Action Modals (`15:50`)
- **Top Bar:** Back arrow, `Goal detail`, Edit pencil (`✎`).
- **Hero:** Circular icon + name + target date, large circular progress ring (`0 %`, `0 / 10,000 LKR`), `Last added Week amount` (`LKR 0`), `Estimated time to reach goal` (`No data yet`).
- **Bottom CTAs:** Full-width pill `Add saved amount` + text link `Set goal as reached`.
- **`Add saved amount` Calculator Modal:** Value display (`0`) + blue backspace pill, 4×4 keypad (`7–9 ÷`, `4–6 ×`, `1–3 -`, `. 0 = +`), `Clear`, `Cancel`, `Insert`.
- **`Set goal as reached` Dialog:** Warns goal moves to Reached irreversibly (`No` / `Yes`).

### 8.3 New Goal & Edit Goal (`15:50`–`15:51`)
- **New Goal Step 1:** `×`, `New goal`; `"What are you saving for?"`, `Name`, `Create goal` pill button, `"Some things people save for:"` 2-column preset circle grid (`NEW VEHICLE`, `NEW HOME`, `HOLIDAY TRIP`, `EDUCATION`, `EMERGENCY FUND`, `HEALTH CARE`, `PARTY`, `KIDS SPOILING`, `CHARITY`).
- **New / Edit Goal Form:** Top bar adds Pause (`⏸`) & Trash (`🗑`) in Edit mode + `✓`. Fields: `Name`, `Target amount`, `Saved already`, `Desired date`, `Goal color`, `Icon`, `Note`.
- **Pause Confirmation Dialog:** `"Do you really want to pause the goal?"` (`Cancel` / `Pause`).

---

## 9. Debts

### 9.1 Debts List (`15:51`)
- **Top Bar:** `☰`, `Debts`, Search (`🔍`), tabs `Active` | `Closed`.
- **Active Tab:** `I Lent` header with red underline; cards display `<NAME> OWES ME`, person name, description, amount (`LKR 2,000.00`), date/due date, `Add Record` footer link.
- **Closed Tab:** Cards display `Repaid` or `Forgiven`, date, and `Delete debt` footer link.
- **Speed-Dial `+` FAB:** `I Lent` (upward icon) and `I Borrowed` (downward icon).

### 9.2 Debt Creation Flows (`15:51`–`15:52`)
- **`Choose debt type` (for `I Borrowed`):** Green icon `I borrowed from someone` (`CREATE DEBT`) vs Amber icon `Loans from bank, Credit card` (`CREATE DEBT ACCOUNT`).
- **Existing Record Interstitial:** `"Do you already have this debt record in the app?"` → `Yes, select record` (`Select Record` list) or `No, skip`.
- **`I Lent` / `I Borrowed` Form:** `×`, title, `✓`, `Name` (`To whom you have lent?` / `From whom you have borrowed?`), `Description` (`What was it for?`), `Account`, `Amount in LKR`, `Date`, `Due date`.

### 9.3 Debt Records Detail (`15:52`–`15:53`)
- **Top Bar:** Back arrow, `Debt Records`, `⋮` overflow (`Forgive debt`, `Edit debt`, `Delete debt`).
- **Body:** `Total: -LKR 2,000.00` bar, linked transaction rows, bottom pill `+ Add Record`.

---

## 10. Shopping Lists, Warranties & Loyalty Cards

### 10.1 Shopping Lists (`15:49`–`15:50`)
- **List Overview:** Empty state (`"Plan before you shop"`) or summary cards (`F`, `0/1 items`, `LKR 6 Estimate`, `Share list`), `+` FAB.
- **`New shopping list`:** `×`, `New shopping list`, `"Name your list"`, `Name` field, `Create list` pill.
- **Shopping List Detail (`F`):**
  - Top bar: Back arrow, list name, `⋮` overflow (`Notifications`, `Rename shopping list`, `Create record`, `Share list`, `Delete list`).
  - Empty state (`No items in list`) with bottom-docked quick entry (`Item name` | `Price`); populated items show checkbox, title, right-aligned price (`6.00`), drag reorder handle (`≡`), and `+` FAB.

### 10.2 Warranties (`15:49`)
- **Top Bar:** `☰`, `Warranties`, Search (`🔍`).
- **Empty State:** Shield-check icon, `"Keep your warranties in one place"`.
- **Speed-Dial `+` FAB:** `12 month's warranty`, `24 month's warranty` (pencil icon pills).

### 10.3 Loyalty Cards (`15:48`–`15:49`)
- **Empty State:** `☰`, `Loyalty cards`, Search (`🔍`), card-% illustration, `+` FAB.
- **Scanner Viewfinder:** Dark camera preview with red horizontal laser scanline, prompt `"Place a barcode inside the viewfinder rectangle to scan it."`, bottom pill CTA `Enter manually`.
- **`New Loyalty Card`:** `×`, `New Loyalty Card`, `✓`; fields: `Card name` (`Enter the merchant's name (Tesco, Shell, Starbucks, ...)`), `Card color`, `Card number`, `Note`, and live bottom barcode (1D for digits) or QR code (2D for URLs) preview.

---

## 11. Currency Rates, Locations, Exports & Group Sharing

- **`Currency rates` (`15:48`):** Card `"Currency rates / Click on pair to change it"` with 3 pairs (`LKR/USD 333.54`, `LKR/GBP 437.03`, `LKR/EUR 365.34`), `"Data from CurrencyLayer"`. Tapping opens `Select pair` scrollable radio dialog (`Back` dismiss).
- **`Locations` (`15:47`):** Map canvas with top-left `Show heatmap` checkbox card + bottom timeframe sheet (`7D`, `30D`, `12W`, `6M`, `1Y`).
- **`Exports` (`15:47`):** Form (`Account`, `Type`, `Payment Type`, `From`, `To`, `Include account transfers` checkbox) + 3 colored pill buttons: `PDF` (`#F44236`), `XLS` (`#4CB050`), `CSV` (`#8BC24A`).
- **`Group sharing` (`15:48`):** White circle group icon, `"Share your finances"`, bottom pill `Create group`.

---

## 12. Settings Ecosystem

### 12.1 Settings Root (`15:39`)
- `User profile`, `Premium plans` (dimmed when Lifetime active), **`General`** section (`Accounts`, `Categories`, `Labels`, `Templates`, `Filters`, `Automatic rules`, plus scrolled `Currencies`, `Notifications`, `Security`, `Advanced settings`, `Personal data & Privacy`).

### 12.2 User Profile (`15:39`)
- `←`, `User profile`, `✓`; avatar circle, `First name`, `Last name`, disabled `Email`, coral `Logout` pill button (`#F64F63`).

### 12.3 Categories & Subcategories (`15:40`–`15:42`)
- **`Edit category`:** `ALL CATEGORIES` list of all 11 top-level categories.
- **Category Detail (`Food & Drinks`, etc.):** Large colored icon + edit pencil, `Name` + edit pencil, `Category nature` (`Need` / `Want` / `Must`) + edit pencil, `Show` switch, `SUBCATEGORIES` list, `+` FAB (on subcategory level as well).
- **`Create new subcategory`:** `×`, `Create new subcategory`, `✓`; `Name`, `Category nature` dropdown, `Select color`, `Icon` picker.

### 12.4 Labels (`15:42`–`15:43`)
- **List:** Reorderable label items (colored rounded square + name + `≡`), `+` FAB.
- **`Add label` / `Edit label`:** `×`, title, Trash (edit only), `✓`; `Name`, `Color`, `Auto assign to new records` switch, `Archive` switch (edit only).

### 12.5 Templates (`15:43`–`15:44`)
- **List:** Reorderable templates (colored icon tile + name + `≡`), `+` FAB.
- **`New template` / `Edit template`:** `×`, title, Trash (edit only), `✓`; `Name`, `Amount in LKR`, `Account`, `Category`, `Payment Type`, `Labels`, `Note`, `Payee`, `Type`, `Place`.

### 12.6 Filters (`15:45`)
- **`Add filter`:** `×`, `Add filter`, `✓`; `Name`, `Type` (`Both`), `Record confirmation` (`All`), `Categories` (`All`), `Labels` (`+ Add label`), `Currencies` (`LKR`), `Payment Type` (`All`), `Status` (`All`), `Transfers` (`Include`), `Debts` (`Include`), `Text search`.

### 12.7 Automatic Rules (`15:45`)
- **3-Slide Onboarding Carousel (`Add Automatic Rule` CTA):** *"Assign categories and labels automatically"*, *"Recognize your transfers automatically"*, *"Add Automatic Rule from your Record"*.
- **Rule Type Chooser:** `Income / Expense` vs `Transfer`.
- **`New Automatic rule` (Income / Expense):** `Name`, `MATCHING CRITERIA` (`(i)` info dialog `"How to choose a keyword"`, `Keywords`, `Type` [`None`, `Income`, `Expenses`]), `ACTIONS` (`Category`, `Labels`).
- **`New Automatic rule` (Transfer):** `Name`, `ACCOUNTS` (`From account`, `To account`), `MATCHING CRITERIA` (`Keywords`), `ACTIONS` (`Category`: locked `Transfer, withdraw`, `Labels`).

### 12.8 Currencies (`15:46`)
- **List:** `LKR` (`Sri Lankan Rupee`) + `≡` reorder handle + `+` FAB; tapping referential currency shows bottom toast `"Cannot modify this currency, because it is referential."`
- **`New currency`:** `×`, `New currency`, `✓`; `Select currency`, `Rate`, `Inverse Rate`, `Refresh from server` blue pill button, `Code`, `Symbol`.

### 12.9 Notifications, Security, Advanced & Privacy (`15:46`)
- **`Notifications`:** Toggles for `Daily reminder` (20:00 daily), `Accounts`, `Unconfirmed records`, `Budgets`, `Planned payments`, `Debts`, `Imports`, `New blog posts`, `Income`, `Currency rate updates`.
- **`Security`:** `PIN` ("Require PIN on startup"), `Fingerprint` ("Require Fingerprint on startup").
- **`Advanced settings`:** `Number format` (use decimals switch), `Active module after launch` (`Dashboard module` switch), `Initial day of the month` (`Beginning of the accounting period: 1`).
- **`Personal data & Privacy`:** `DOCUMENTS TO REVIEW` (`Privacy Policy`, `Terms of Services`), `EMAILS & MESSAGES SETTINGS` (`Email and messages` switch), `DATA PORTABILITY` GDPR copy (`support@example.com`, `dpo@example.com`), `Delete all user data` dark pill, `Delete Profile and all data` red pill.
