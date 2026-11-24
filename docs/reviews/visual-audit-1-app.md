# Visual and UX audit 1 — signed-in surfaces (chat, account, admin)

Independent critique against `docs/design/design-system.md` ("Datum") and the owner's bans.
Sources: every image in `screenshots/audit/app`, `screenshots/audit/admin`, `screenshots/chat`, plus a
read-only Playwright pass on `http://127.0.0.1:3000` (sub@ and free@ dev accounts, no messages sent) to
measure element boxes. Nothing was edited.

Two notes on the evidence:

- The round "N" bubble at bottom-left of most captures is the Next.js dev indicator, not product UI. It hides the
  sidebar avatar and part of the composer in the supplied images; I re-captured without it before judging those areas.
- `screenshots/chat/*` were rendered with the **fallback font** (Arial-like glyphs); `screenshots/audit/*` with real
  Archivo. Real Archivo sets about 6 % wider ("Search conversations" 135 px vs 143 px). Several defects below exist
  only with the real font, so the `chat/` set understates them.

Overall: the direction is distinctive and mostly free of the banned tells (no gradients, glass, card grids, badges
or shadows). What keeps it below Linear/Raycast finish is (a) one trust-breaking data error, (b) mobile tables and
tap targets, (c) three shells that do not share a grid or type scale, and (d) mono and pink used more widely than
the system allows.

---

## P1 — must fix

### 1. Free account is shown "$20.00 left · renews Tue 1 Dec"
- **Where:** chat sidebar footer, all widths and themes, user without a plan (`screenshots/chat/free-1440-light.png`, `notfound-1440-light.png`; reproduced live as free@pinai.local).
- **Problem:** the sidebar shows a full credit rule and "$20.00 left" while `/account/usage` for the same user says "No credit yet" and the composer says "A plan is needed to chat".
- **Why it matters:** the product sells a measurement. A figure that is wrong on the most visible surface undermines every other figure.
- **Fix:** in `src/components/chat/sidebar.tsx` (footer, ~l.126-135) branch on plan state: with no active plan render "No plan · See pricing" (link to `/pricing`) and no `CreditRule`. Make sure the wallet payload carries plan status rather than a default allowance.

### 2. Disabled primary buttons look like a faded, broken pink button
- **Where:** composer Send (empty input) at every width and theme; "Save name" on `/account`; same pattern in dark (muddy maroon with dark text, about 2:1).
- **Problem:** `disabled:opacity-45` on an accent fill gives washed pink with white text. Send is in this state most of the time, so the resting composer always shows a low-contrast pink slab that reads as a rendering fault. On the free account the Think switch is also shown *on* in faded pink.
- **Why it matters:** it is the primary action of the product, and it also breaks "one loud thing per view" while nothing is actionable.
- **Fix:** in `src/components/ui/button.tsx` give `primary` an explicit disabled style instead of opacity: `disabled:bg-surface-2 disabled:text-fg-3 disabled:border-line` (flat, neutral). Keep opacity only for secondary/ghost. In `src/components/ui/switch.tsx` render a disabled switch as off/neutral regardless of `checked`. On `/account`, hide "Save name" until the field is dirty.

### 3. Keyboard hint overflows its chip in "New conversation"
- **Where:** chat sidebar, 1440, light and dark (all `audit/app/chat*-1440-*`).
- **Problem:** "Ctrl+Shift+O" spills past the right border of its `Kbd` box and nearly touches the label. It only fits with the fallback font.
- **Why it matters:** it is the first control in the app and is visibly broken on every desktop page load.
- **Fix:** `src/components/chat/sidebar.tsx` l.71: render separate keys as in the shortcuts dialog (`Ctrl` `⇧` `O`) or shorten to `⇧⌘O` / `Ctrl ⇧ O`; add `shrink-0 whitespace-nowrap` to the Kbd and `min-w-0 truncate` to the label. The 260 px sidebar cannot hold a 16 ch label plus a 12 ch mono chip.

### 4. Usage tables hide cost on phones
- **Where:** `/account/usage` at 375, light and dark.
- **Problem:** "This week by model" shows Model / Requests / Input tokens and cuts off Output tokens and Cost. "Recent requests" shows only Time and Model; Kind, Tokens, Cost and Outcome are off-screen (`min-w-[520px]` / `min-w-[720px]` inside `overflow-x-auto`) with no hint that the table scrolls.
- **Why it matters:** cost is the reason the page exists, and on mobile it is invisible.
- **Fix:** `src/components/account/usage-tables.tsx`: below `sm`, render each request as a two-line row (line 1: model + cost right-aligned; line 2: mono time · tokens · outcome). For the by-model table drop to Model / Requests / Cost. Remove the `Kind` column everywhere (every row says "Chat").

### 5. Chat tables and code are clipped on phones with no scroll cue
- **Where:** conversation at 375 (`audit/app/chat_…-375-*`, live top-of-thread capture).
- **Problem:** the markdown table cuts mid-word ("Contex", "1") at the content edge; the code block cuts mid-token. Both scroll horizontally but nothing shows it.
- **Why it matters:** it reads as a broken layout, and table/code answers are the core use.
- **Fix:** `src/components/chat/markdown.tsx` l.112 and `code-block.tsx`: bleed the scroller to the screen edge (`-mx-4 px-4` below `sm`) so content runs off the viewport rather than stopping at an invisible wall, and reduce table cell padding to `px-2` below `sm`. Add a "Wrap" toggle beside "Copy" in the code header.

### 6. Admin Models table is cut off at 1440
- **Where:** `/admin/models` 1440 (last header reads "Cos", values "$0"); at 375 only 3 of 12 columns are visible.
- **Problem:** twelve `whitespace-nowrap` columns exceed the content width on a standard laptop.
- **Why it matters:** a two-row table that does not fit the screen is the clearest unfinished signal in admin.
- **Fix:** `src/components/admin/models-table.tsx`: merge the prices into one "In / cached / out per 1M" mono column, move "Provider model id" under the name as a mono sub-line, and drop Vendor. Below `md`, render each model as a definition list using `Row` from `kit.tsx`.

### 7. Touch targets in the composer and account are 20–36 px
- **Where:** measured at 375: model segments 24 px high, Think switch 36×20, Send 84×36, code "Copy" 64×28, theme segments 28 px, "Your plan" / "Usage" / "Plan details" links 15 px high.
- **Problem:** the system requires ≥ 40 px on touch layouts; `chat-notes.md` claims "targets are >= 40px". Only the message actions and the menu button comply.
- **Why it matters:** the model switch and Think toggle sit 8 px apart directly above Send, so mis-taps cost money.
- **Fix:** `src/components/ui/switch.tsx`: add `[@media(pointer:coarse)]:h-10` to segmented buttons and wrap the switch in a 40 px hit area (padding on the label, visual size unchanged). `button.tsx`: `md` → `h-10` on coarse pointers. `composer.tsx` l.177: label `h-10` on coarse. Give inline links `py-2`.

### 8. Three shells with three grids and three heading scales
- **Where:** chat vs account vs admin at 1440.
- **Problem:** chat has the logo at x=16 in a sidebar; account uses a centred 1200 px container (logo at x=120) with top tabs and a 40 px condensed H1; admin has the logo at x=16 full-width, a left nav at x=50, content at x=236 and a 22 px regular-width H1 (`kit.tsx` l.24 hard-codes `text-[22px]` instead of a `type-*` class). Chat → Usage moves the logo 104 px and changes the navigation model; admin has no route to Account.
- **Why it matters:** this is the biggest gap to Linear-level coherence. It feels like three apps by three authors.
- **Fix:** pick one app frame. Recommended: reuse the chat sidebar frame (logo top-left at x=16, 260 px rail, credit rule and account at the bottom) for account and admin, with the rail listing section links. At minimum: left-align the account header to the same 16/24/32 gutters as admin (`src/app/(app)/account/layout.tsx`), use `type-h2` for page titles in both account and admin (`kit.tsx` `PageHeader`), and use one section-heading class (`type-h3`) everywhere.

---

## P2 — should fix

### 9. Mono is used for labels and prose, not only figures
- **Where:** turn margin (`model / in / out / cost / time`, "Demo reply", "Not from a real model.", "Stopped"), mobile meta line, top-bar model name, "Active · manual activation" (usage, plan), the renewal date inside a sentence on `/account/usage`, sidebar "left · renews".
- **Problem:** the system reserves Commit Mono for what the machine counted. Here whole sentences and status words are mono, so the transcript edge reads like a debug console and figures stop standing out.
- **Fix:** `src/components/chat/turn.tsx` l.225-260: labels and sentences in Archivo 12 px `fg-3`, mono on values only. `StatusText` (`ui/misc.tsx`) should never be mono. In `account/usage/page.tsx` set the renewal sentence in sans.

### 10. Too much pink in the composer
- **Where:** chat, focused composer with Think on (`chat/jump-1440-light.png`, `thinking-1440-light.png`, `composer-375-light.png`).
- **Problem:** a 1 px accent border around the whole 650 px composer, the accent Think switch, the accent Send, the accent active-row marker and the pin are all visible at once. The system says one loud thing, under 3 % of the screen.
- **Fix:** `composer.tsx`: focus state → `border-fg` (or `line-strong` → `fg`), no accent. `switch.tsx`: "on" → `bg-fg` with a `bg` knob. Accent stays on Send and the pin.

### 11. The Think control is unclear
- **Where:** composer, all widths.
- **Problem:** a small square switch whose off state (grey knob on grey track) looks like a disabled checkbox, labelled only "Think". Nothing says it costs more (the account page does: "This uses more credit").
- **Fix:** `composer.tsx`: make it a text toggle button in the segmented style ("Reasoning off" / "Reasoning on"), with tooltip "Model reasons before answering. Uses more output tokens." Use the same word in `/account` ("Thinking on by default" → "Reasoning on by default").

### 12. Mobile composer spends a third row on Send
- **Where:** chat at 320/375.
- **Problem:** the composer is 140 px tall: textarea, then model switch + Think, then Send alone on a third row with empty space to its left. Model names are cut to "DeepSeek V4.1" / "GLM 5.3" and the top bar shows no model at all on phones.
- **Fix:** `composer.tsx`: below `sm`, one control row: a single model button showing the active model (opens a `Menu` with both models and prices), the reasoning toggle, then a 40×40 icon-only Send at the right. Put the cost estimate in the placeholder row or drop it on phones.

### 13. Cost figures that round to nothing
- **Where:** composer estimate "≈ 4 tok · ≈ $0.0000"; turn cost "$0.0000"; usage "0.0% of the weekly credit"; headline "$19.99 left" beside "Used $0.0072"; admin "Consumption $0.01 — Real $0.00 · Demo $0.01".
- **Problem:** zeros presented as measurements, and precision that changes between places (2 and 4 decimals) so sums do not visibly reconcile.
- **Fix:** in `src/lib/money` add one formatter: below $0.0001 show "< $0.0001"; percentages below 0.1 show "< 0.1 %". Hide the composer estimate under a threshold (for example below $0.001). On the usage headline show remaining at the same precision as "used" when used < $0.01, or add "(rounded)".

### 14. The credit rule does not say which way it reads
- **Where:** `/account/usage` and sidebar.
- **Problem:** scale $0→$20 with the pin at $19.99 meaning *remaining*. Most meters plot *used*, so a full week looks like a spent week at a glance; the sidebar version has no labels at all. At 1440 the pin's stem also overhangs the "$20" end tick, and the rule (896 px), stats table (520 px) and section hairlines (1200 px) end at three different x positions.
- **Fix:** `src/components/ui/credit-rule.tsx`: draw the spent span from $0 as a thicker `fg` segment and leave the remaining span as hairline, with the pin at the boundary; label the ends "spent" / "left". In `account/usage/page.tsx` put rule and stats on one 12-column grid (rule cols 1–8, stats in the margin cols 10–12, as the system's "margin" intends).

### 15. Demo mode is explained three times in one reply, and contradicts itself
- **Where:** chat empty state, every reply, turn margin, usage legend, admin.
- **Problem:** empty state: "Credit use is recorded the same way." Reply body: "never counts against the provider budget." Admin: "No real credits are consumed." Usage legend: "The cost is simulated at real prices." A subscriber cannot tell whether a demo reply reduces their $20 (it does: $19.99). Each reply also carries a blockquote, a margin label and an explanatory closing paragraph.
- **Fix:** one sentence used everywhere: "Demo mode: replies are canned, not from a model. They are deducted from your weekly credit at the real price so you can see how credit works." Apply in `chat/empty-state.tsx`, `turn.tsx` margin, `usage-tables.tsx` legend and the admin banner. In the admin banner (`src/app/admin/page.tsx`) remove the duplicated "Demo mode / Demo mode:" title + first line.

### 16. Plan page: jargon and a non-billing admission, with half the page empty
- **Where:** `/account/plan` at all widths.
- **Problem:** "Active · manual activation" in green mono; "Not charged yet. Payments are not live."; a row "Custom harnesses — Not available yet" (meaningless to a subscriber); two rows both labelled "Model"; an H2 "PinAI" set as large as a headline. On Usage a never-subscribed user sees Plan "Ended".
- **Why it matters:** this is where a paying user checks what they pay for, and it reads like internal notes.
- **Fix:** `src/app/(app)/account/plan/page.tsx`: status "Active" with sub-line "Early access — activated by the PinAI team, no card charged yet." One "Models" row listing both. Delete the harness row. Replace the "PinAI" H2 with the price line (`$10.00 / month` in mono, `type-h2`). For no plan show "No plan" rather than "Ended" (`usage/page.tsx`).

### 17. Plan has no place in navigation
- **Where:** account header.
- **Problem:** the tabs are Chat / Usage / Account; Plan is reached only by a 12 px "Plan details" link or a text link at the bottom of Account, and highlights "Account" when open. Subscribers have no route to Admin, and admin has no route to Account.
- **Fix:** `src/components/account/account-nav.tsx`: tabs Chat / Usage / Plan / Account (add Admin for admins). Remove the "Plan and usage" section from `account/page.tsx`.

### 18. Account form: three save models, a native select, a 1000 px dead column
- **Where:** `/account` 1440 and 375.
- **Problem:** Profile and Password each have a pink primary button, Preferences needs "Save preferences" for two toggles, and Theme applies instantly. Three accent buttons are on screen at once. The "Default model" control is an unstyled browser `<select>` (the only stock control in the app). Fields stop at x=1008 leaving the right third empty.
- **Fix:** autosave preferences on change with the existing `saved-note.tsx` ("Saved") and delete "Save preferences"; make "Save name" and "Change password" `secondary`. Replace the select with `SegmentedControl` (three options) in `preferences-form.tsx`. Cap the section grid at about 880 px or use the right column for hints.

### 19. Icon-only message actions are small and far from what they act on
- **Where:** transcript, desktop.
- **Problem:** the edit pencil sits at the far right edge of the 648 px column, away from a short prompt; copy and regenerate are two unlabelled 16 px glyphs under the answer in `fg-3`. The top-bar keyboard glyph is also icon-only. The system says text labels come first.
- **Fix:** `turn.tsx`: place "Edit" directly after the prompt text; render answer actions as text buttons ("Copy", "Regenerate") in 12 px `fg-2`, matching the code block's "Copy". Replace the top-bar glyph with a `?` Kbd in `chat-view.tsx`.

### 20. The top bar duplicates the composer
- **Where:** chat header ≥ 768.
- **Problem:** the active model is shown in mono top-right and again as the selected segment in the composer; on phones it disappears. The header title on a new chat is "New conversation", repeating the sidebar button.
- **Fix:** `chat-view.tsx` header: remove the model name; use the space for conversation actions (rename, pin, delete) that are currently only in the sidebar row menu. Leave the title empty on a new chat.

### 21. Empty state is stranded top-left on wide screens
- **Where:** `/chat` at 1440 (`audit/app/chat-1440-*`).
- **Problem:** content occupies x=292–940 in the top half; about 470 px on the right and a 340 px vertical gap above the composer are empty. The margin column, which is the brand's signature, is unused here. The H2 names the model instead of orienting the user, and the demo note is the most prominent block.
- **Fix:** `src/components/chat/empty-state.tsx`: put model facts (prices, context, weekly credit left) in the right margin column using the same `dl` as the turn margin; anchor the example prompts to the bottom of the column, directly above the composer, so the eye lands where typing happens.

### 22. Admin Overview: columns that do not align, and a boxed banner
- **Where:** `/admin` 1440.
- **Problem:** the two Ledger columns have rows of different heights (some with sub-notes), so hairlines never line up across the gutter; the Services list ends at x=812 while Ledger's left column ends at x=788. The demo banner is a full warn-coloured box (the system says no box where spacing can hold a group; every other notice uses a left rule). "12" provider errors is coloured accent pink, colliding with the brand colour, when `danger` exists.
- **Fix:** `src/app/admin/page.tsx`: one CSS grid with shared row tracks (or a single column with the sub-note inline in `fg-3`); Services on the same column width; banner → left-rule notice like `empty-state.tsx`; error count in `text-danger`.

### 23. Admin on phones: clipped tabs and tables
- **Where:** `/admin/*` at 375.
- **Problem:** the tab strip cuts "Settings" mid-word and hides "Audit log" with no fade or cue; Users shows Name and Email only (role, status, plan, usage off-screen); provider events show three columns.
- **Fix:** `src/components/admin/nav.tsx`: add `scroll-px-4` and scroll the active tab into view on mount, plus a 24 px `bg`-coloured mask at the right edge. `kit.tsx` `DataTable`: accept a `mobile` render prop for stacked rows; use it for Users (name, email, then status · plan · used).

### 24. Admin Settings alignment
- **Where:** `/admin/settings` 1440 and 375.
- **Problem:** the 28 px "Save" sits 7 px lower than the 36 px input beside it and looks like a greyed tag; "Allow over-allocation" is a heading set in danger colour (the system: colour always with a word, not as a heading style); "Enable over-allocation" is a small neutral button for the one dangerous action.
- **Fix:** `src/components/admin/settings-form.tsx`: `size="md"` Save aligned with `items-end`; heading in `fg` with a `StatusText` "Danger" beside it; the button uses the `danger` variant.

### 25. Fallback font is 6 % narrower than Archivo, and Archivo spaces unevenly at UI sizes
- **Where:** all surfaces. Compare `screenshots/chat/empty-1440-light.png` (fallback) with `audit/app/chat-1440-light.png` (Archivo).
- **Problem:** (a) the swap reflows text on load and is what breaks finding 3; (b) in the Archivo captures word spaces collapse and letter gaps are uneven at 12–15 px ("work weekin a table", "use ful", "harnesses" reading as "hamesses"). (b) may be headless Linux rasterisation — check on macOS and Windows before acting.
- **Fix:** `src/app/layout.tsx`: set `adjustFontFallback` correctly or `display: "optional"` so there is no late swap. If (b) reproduces on real hardware, do not use sizes below 13 px for Archivo and test `font-optical-sizing`/static instances for UI text.

---

## P3 — nice to have

### 26. Inline maths lifts the line; display maths clips
- **Where:** transcript, all widths. The superscript in "e^{iπ}+1=0" sits about 6 px above cap height and widens line spacing; the upper limit of the integral is shaved at the top at 1440 (`[&_.katex-display]:overflow-y-hidden` in `markdown.tsx` l.149).
- **Fix:** `.md .katex { font-size: 1.05em; line-height: 1 }` in `globals.css`; replace `overflow-y-hidden` with `py-1` on `.katex-display`.

### 27. Drawer on phones and tablets
- **Where:** `chat/drawer-320-*`, `drawer-768-*`. At 320 the active title runs into the "…" button ("models·"). At 768 rows show a timestamp and no "…": row actions depend on hover, so they are unreachable on a touch tablet with a fine-pointer media match. "New conversation" and "Search" are two stacked full-width boxes with identical weight.
- **Fix:** `sidebar.tsx` l.220-237: `min-w-0 truncate` on the title and a `shrink-0` action button; in the drawer always show the action button (pass `variant="drawer"`), not `hover:none` detection. Make "New conversation" a `secondary` button and Search a borderless field with a bottom hairline.

### 28. "Jump to latest" floats over content
- **Where:** `chat/jump-1440-light.png`, live 375 (covers a code line). A bordered button hovering inside the reading column at the right edge.
- **Fix:** `chat-view.tsx`: centre it on the composer's top edge as a small chip attached to the composer border (`-translate-y-1/2`), `bg-surface`, so it reads as part of the composer.

### 29. Sidebar list is all timestamps on the day it matters least
- **Where:** chat sidebar, desktop. Under "Today" every row carries a mono "00:46"; duplicate titles ("Renamed by test" ×2) are distinguishable only by that. The active row uses `accent-soft` fill plus an accent left rule (two markers).
- **Fix:** `sidebar.tsx`: show the time only on hover/focus or for the active row; keep the 2 px accent rule and use `surface-2` for the active fill.

### 30. Small copy and state details
- Shortcuts dialog (`shortcuts-dialog.tsx`): opens with a pink focus box on the close button, the loudest thing in the dialog — focus the dialog container instead. "Send (Shift+Enter for a new line; see Account settings)" wraps; split into two rows.
- Error turn (`chat/error-1440-light.png`): margin shows "in 0 tok / out 0 tok / $0.00 / Demo reply" for a failed request — show "Not charged" only. The title "The model couldn't answer." in danger colour plus a danger rule is enough.
- Stopped turn (`chat/conv-*`): "Stopped before any text was generated." with a collapsed "Thinking" disclosure that has no duration, and a bare regenerate icon. Add a "Retry" text button as in the error state.
- Usage chart (`daily-chart.tsx`): 27 empty days and one bar; under 7 days of data show the table instead. "Recent requests" lists up to 100 rows with no paging — show 20 and "Show more".
- Account 375: "Usage" subtitle orphans "left." on its own line; add `text-wrap: balance` to page subtitles.
- Admin Provider: two accent buttons on one page ("Switch to live", "Connect and test"), native radios, and the "Terms limitation" paragraph running the full 1140 px (about 150 characters per line) — cap prose at 68ch per the system.
