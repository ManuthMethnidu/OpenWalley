# OpenWalley design system

[Browse the component library](design/system.html) · [Shared light and dark tokens](design/tokens.css) · [Local fonts and licenses](design/fonts/)

## Identity

![OpenWalley folded-ledger logo](design/brand/lockup.svg)

The proposed mark shows an open ledger with a raised page and a visible cover edge. Use the horizontal signature on neutral backgrounds. The exported wordmark consists of outlines, so the logo renders independently of installed fonts.

| Application | Asset and placement |
|---|---|
| App masthead | Use the monochrome mark with the visible app name and inherit the surrounding text color. Use a three-bar menu icon with the accessible name “Open menu” and a 44 px target. |
| Brand signature | Use the [black signature](design/brand/lockup.svg) on light surfaces and the [white signature](design/brand/lockup-reverse.svg) on dark surfaces. Allow a clear margin of one quarter of the mark width. |
| Standalone mark | Use the [black](design/brand/mark.svg) or [white](design/brand/mark-reverse.svg) artwork at its original square proportions. Give standalone logo links an accessible destination name. |
| Browser and phone icon | Use the [square app tile](design/brand/app-icon.svg) at 16 px and above. The [180 px touch icon](design/brand/touch-icon.png) includes its own background and inset. |

## Tokens and components

[The component library](design/system.html) is the live reference for both themes. The historical PNG boards capture the earlier explorations. Change [tokens.css](design/tokens.css) for shared values and [home.css](design/home.css) for app component styles.

| Foundation | Rule |
|---|---|
| Token layers | Neutral primitives such as `--gray-900` feed roles such as `--ink`. Component tokens such as `--action-fill` and `--field-edge` consume those roles. Choose a role by purpose in either theme. |
| Spacing | Use 4 px for optical adjustments, 8 px between controls, 12–16 px inside rows and cards, and 24–32 px between groups. |
| Shape | Use 5 px control corners and 6 px account card corners. Keep separators 1 px. A modal has 8 px corners and a dimmed backdrop. |
| Typography | Use `--type-display`, `--type-section`, `--type-body`, `--type-action`, and `--type-caption` for their named roles. Long notes wrap. Keep amounts and currency together when space allows. |
| Responsive layout | Home stacks by default. The desktop split begins at 800 px. Keep the calculator a single sequence at every width. Keep quick links, filters, tabs, and peer actions in a single horizontally scrollable row. Chart legends can wrap. |

## Interaction and feedback

| Pattern | Behavior |
|---|---|
| Navigation | Name the current screen. A Back action returns to its parent or the draft. Label standalone icon buttons and expose toggle state. |
| Selection | Use equal-width segments for mutually exclusive short lists, checkboxes for independent settings, and searchable pickers for categories. Preserve draft input across pickers. |
| Keyboard and dialogs | Use native controls, visible focus, a named dialog, Cancel, and Escape. Restore focus to the opener when a dialog closes. |
| Validation | Place the correction beside the field, connect it with `aria-describedby`, set `aria-invalid`, and retain input. Explain an unavailable primary action nearby. |
| Pending, empty, error | Name the operation while it is pending. For a filtered empty list, name the active scope. A failed request should offer a retry and preserve the draft. |
| Destructive changes | Name the affected item and the consequence in the confirmation. Keep Cancel accessible. |
| Motion and feedback | Keep balances and row positions stable on save. Show “Record added.” in a status region. Desktop sound is opt-in. Each device keeps its own feedback preference. |
| Privacy | Mask monetary values consistently across balances, rows, and chart readouts when hiding amounts. Label receipt attachments as device-local. |

## Selected mobile Home design

Ledger is the selected direction. Use Bricolage Grotesque for the balance and headings, DM Sans for labels and records, and a solid black Add record button. The spending breakdown uses Journal’s single horizontal bar. Each grayscale segment is proportional to its share of spending, with the category and percentage directly beneath it. Show the period’s total spending above the bar.

![Original Ledger composition with a segmented spending breakdown](design/home-ledger.png)

## Shared foundations

| Element | Working rule |
|---|---|
| Color | White canvas #FFFFFF, primary text #171717, supporting text #535353, dividers #D1D1D1, account surface #E6E6E6 with a 1 px #808080 edge. |
| Layout | Use 24 px outer margins on a phone and 8 px spacing increments. Separate sections with space and thin rules. |
| Typography | DM Sans for controls and supporting text. Right-align amounts in lists and use tabular numerals where supported. Keep currency visible and use explicit plus and minus signs on changes. |
| Charts | Label categories and values directly. Use position, length, and grayscale to communicate proportions. |
| Interaction | Provide at least a 44 px touch area. On adding an item, update the list and give a brief, plain confirmation. Keep the list still and preserve scroll position. |
| Identity | Use the folded-ledger mark beside the Bricolage wordmark on Home, onboarding, and the app menu. Use the square tile for the browser and phone icon. |


## Typography, controls, and component specimens

![Typography, surfaces, actions, field states, lists, spending, and feedback](design/style-guide.png)

Use Bricolage Grotesque 650 for the balance (48/52 px on mobile) and 650 for section headings (24/30 px). Use DM Sans 400 at 16/24 px for paragraphs, 550 at 15/20 px for buttons, and 400 at 13/18 px for captions. Give explanatory paragraphs enough width for natural wrapping. Use the LKR suffix on the headline balance and signed, right-aligned amounts on ledger rows.

The board supersedes the earlier Home image for surface colors. On a white page, the gray fill groups the accounts and the darker edge defines each card. Keep record rows on white with a bottom divider. Use the card treatment for a group or selector, and keep explanatory text on the page.

| Component | Appearance and behavior |
|---|---|
| Primary button | Ink fill, white text, 5 px radius. Reserve it for the screen’s main action. |
| Secondary and text buttons | Outline an alternate action such as Templates. Use plain text for Cancel or Back. |
| Focus, pressed, and disabled | Show a 2 px ink focus ring with 2 px clearance. Use the theme’s hover fill for primary actions and an inset outline while pressed. Use a pale fill and a nearby explanation when saving is unavailable. |
| Text field | Visible label above a bordered field. Keep entered text when validation fails and show the correction directly below the field. |
| Mode selector | Give Income, Expense, and Transfer equal width. The active mode has white text on an ink fill. |
| Spending | Keep the single proportional line. At narrow widths, move crowded labels into a wrapping legend with matching swatches. |
| Feedback | Show a brief “Record added.” confirmation after saving. An empty filtered list reads “No records this month.” |

## Add record on mobile

![Calculator and More details record-entry designs](design/record-entry.png)

The record flow starts from Add record. The default expense view keeps the amount, account, category, templates, and arithmetic keypad together. Income shows a plus sign. Transfer swaps Account and Category for From account and To account and shows the target amount. Account, category, and template selectors each open a picker and preserve the draft amount on return.

More details opens a second surface for optional fields. Done returns to the calculator with the draft intact. Save record commits it once. A receipt photo stays local to its device. The [working mockup](design/home.html#add-record) supports income, expense, and same-currency internal transfer. Searchable categories, the optional note, and local date and time editing are interactive. Receipt photos and other extended metadata remain design references.

Reference captures: [expense](SS/157.jpg), [transfer](SS/158.jpg), [income](SS/159.jpg), [account picker](SS/161.jpg), [category picker](SS/162.jpg), [templates](SS/163.jpg), [details](SS/164.jpg), and [receipt fields](SS/165.jpg).

[Original Home type exploration](design/home-type-studies.png)

## Dark mode

Use a charcoal canvas with lighter account cards, a visible neutral edge, and pale text. Reserve the brightest filled surface for the primary action or selected mode. Body text, focus rings, numeric signs, and directly labeled spending percentages retain their roles across themes.

| Role | Light | Dark |
|---|---|---|
| Canvas | #FFFFFF | #151515 |
| Account card | #E6E6E6 | #303030 |
| Card edge | #808080 | #808080 |
| Primary text and action fill | #171717 | #F2F2F2 |
| Secondary text | #535353 | #BCBCBC |
| Divider | #D1D1D1 | #484848 |
| Spending segments in label order | #333333 / #777777 / #AAAAAA | #DDDDDD / #AAAAAA / #777777 |

Home follows the device’s appearance on first visit. The three-bar header button opens Menu. Settings contains the Dark mode switch. The lock beside the hamburger toggles amount visibility. Tap the hamburger again, press Escape, or tap outside a menu card to dismiss the menu. Both choices are stored on this browser.

[Home in dark mode](design/home-dark.png) · [Dark component specimens](design/style-guide-dark.png) · [Dark record entry](design/record-entry-dark.png)

## Onboarding motion

The [six-slide welcome tour](design/index.html?tour=1) follows the illustration, heading, caption, pager, and persistent Start now action in captures 185–190. Before the first slide, the name slides onto a black canvas, settles below center, and the folded-ledger mark opens above it. The logo comes into focus from a 9 px blur as its left leaf opens. The same two elements dock in the header as the first slide appears. Subsequent illustrations introduce accounts, spending, goals, budgets, and planned payments. Swipe, tap a dot, or use Back and Next to change slides. The final Get started button opens the choice of local use, signup, or sign-in. New ledgers ask for a device-local name and optional age, then offer a records import or a cash opening balance. Bank is opt-in. Slides come into focus from a 2 px blur over 230 ms. Reduced-motion mode shows the completed illustrations immediately. An existing trial user can replay the tour from Menu and return to their ledger.

## Record entry studies

[View the three mobile screens in light or dark](design/record-patterns.html). These are static proposals based on the [category picker](SS/162.jpg), [record details](SS/164.jpg), and [transfer calculator](SS/158.jpg).

- **Category picker.** Keep the draft amount and account visible. Frequent choices and search shorten the path into the category tree. Selecting a row sets a checkmark. Use Groceries applies the choice and returns to the calculator. Cancel retains the previous category.
- **Date and time.** Prefill from the device when the draft starts. Apply to draft returns to More details; Done returns to the calculator. Save record commits the draft once. Cancel in the date editor discards only its pending date and time changes.
- **Internal transfer.** Show the source, destination, and receiving amount together. The accounts must differ. For the same-currency example shown, Bank decreases by 5,000 LKR and Cash increases by the same amount. Total balance and spending stay unchanged.

## Category icons

The [category specimens](design/system.html#category-icons) cover the seven selectable expense categories. The calculator and picker share the same pictograms, including search results and frequent choices. Draw at 24 × 24 with rounded 1.65-unit strokes, display at 22 px, and inherit the label color so selection and dark mode remain legible. Keep the visible name beside the icon and hide the duplicate graphic from screen readers.

## Records list and detail

[Light board](design/records-light.png) · [Dark board](design/records-dark.png). Group the list by day, keep the currency in the list header, and align signed amounts on the right. Opening a row carries its category icon, amount, account, and time into the detail screen. Edit record is the primary action there. Returning to Records should restore the previous filters and list position.

## App screen coverage

The [mobile menu](design/screens.html#menu) opens the ledger, planning tools, reports, and settings. Capture numbers remain available as direct design-reference routes. Open a state by number, for example [budget setup](design/screens.html#115), [transfer entry](design/screens.html#158), or [onboarding](design/screens.html#185). Form drafts, sample charts, and local preview preferences illustrate the reference flows. Hosted registration, bank connections, camera decoding, and device authentication require separate services or integrations.

### Home quick links

Show up to four touch targets under the account balances. Pinned destinations appear first in the user's chosen order, followed by distinct recently opened modules. Use Add record, Records, Budgets, and Statistics to fill unused slots when suggestions are enabled. Settings → Home quick links supports pinning, reordering, hiding destinations, and turning suggestions off. Turning suggestions off clears the recent list and stops recording visits. Store only destination IDs on this device, separately for the trial and design preview.


### Horizontal button rows

Use the [interactive example](design/system.html#button-rows) for quick links, category shortcuts, filters, report tabs, and groups of peer actions. Keep labels on one line at their intrinsic widths and preserve 44 px touch targets. Use native horizontal scrolling and allow keyboard focus to move across the entire row.

Show a 22 px gradient with a 3 px blur at each edge that has hidden content. At the beginning only the trailing edge softens. While scrolling through the middle both edges soften. At the end only the leading edge softens. When every item fits, both edges stay clear. Keep edge overlays transparent to taps.

### Mobile interaction

Use tabular figures for ledger values. Animate balance changes with Number Flow. When privacy mode is on, replace the amount immediately with a fixed-length random symbol string. Pressed buttons scale to 0.97 from the contact point. Invalid fields use a red outline, a short shake and a text error. Respect reduced motion. Keep targets at least 44px, dropdown triggers 48px and mobile input text at least 16px. Fade and blur only the overflow edges that have more content. System bars and safe areas must leave primary actions reachable.

Hide native scrollbar tracks while preserving scrolling. Fade and blur the viewport edge only when content extends past it. Use the same directional cue on horizontal action rows.

During onboarding, center the logo and name in the header. On entry to Home, move the lockup left and fade in the amount lock and menu on the right. Use the settled layout immediately with reduced motion.
