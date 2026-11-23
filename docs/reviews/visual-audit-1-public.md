# PinAI Public Surface — Visual & UX Audit 1

**Scope:** All 42 public screenshots in `screenshots/audit/public/` (`home`, `pricing`, `sign-in`, `sign-up`, `forgot-password`, `terms`, `nope` across `375`, `768`, `1440` in `light` and `dark`), evaluated against [docs/design/design-system.md](/home/t3code/.t3/projects/newpinai/docs/design/design-system.md) ("Datum") and benchmarked against `linear.app`, `raycast.com`, `resend.com`, `stripe.com`, and `vercel.com`.  
*(Note: the floating `(N)` badge at the bottom-left of screenshots is Next.js DevTools and is excluded from this audit.)*

---

## Executive Verdict

The token palette, Archivo/Commit Mono pairing, sharp 0/2px geometry, and absence of slop gradients/glassmorphism give PinAI a clean starting point. However, the public site currently falls well short of Linear/Vercel/Stripe finish:

1. **The signature visual element is broken in production renders.** `DrawIn`'s `clipPath` scroll-reveal hides the `CreditRule` in Section 2 at all widths (`1440`, `768`, `375`) and hides the Hero `CreditRule` at `768` and `375`, leaving blank vertical gaps with a solitary 1px `$0` tick.
2. **The Hero demo undermines trust on first load.** It freezes mid-sentence (`"Three entries..."` with only two printed, ending on `"will■"` at `375px`), shows placeholder `–` dashes for `Tokens` and `Cost`, and leaves the balance at `$20.0000 of $20.00`.
3. **Below the Hero, the site reads like a wireframe.** Alternating `h2` + short paragraph + `192px` vertical section padding (`py-24`) + empty right-hand margin columns (`cols 9–12`) make `home`, `pricing`, and `terms` feel sparse, repetitive, and visually flat rather than engineered.
4. **Auth and 404 feel bolted on.** Auth has a ~650px vertical void in the desktop sidebar and a bulky 4-line mono header block on mobile; `404` strips away the header nav, `ThemeToggle`, footer, and margin system entirely.

---

## Prioritized Findings (20)

### P1 — Must Fix

#### 1. `DrawIn` clips `CreditRule` into invisibility in Section 2 (`1440/768/375`) and Hero (`768/375`)
- **Where:** `home-1440-light/dark`, `home-768-light/dark`, `home-375-light/dark`
- **What is wrong:** In Section 2 ("Twenty dollars, every week.") at every width, and inside the Hero at `768px` and `375px`, the entire `CreditRule` track, `$5`/`$10`/`$15`/`$20` labels, and pink pin are clipped away—leaving a ~56px blank void with only a faint vertical `$0` tick line on the far left. Cause: [draw-in.tsx](/home/t3code/.t3/projects/newpinai/src/components/marketing/draw-in.tsx#L7-L22) initializes `clipPath: "inset(-8px 100% -8px -8px)"` until `useInView` with `margin: "0px 0px -10% 0px"` fires. On tablet/mobile the stacked Hero rule starts below that 90% threshold, and Section 2 is invisible whenever IntersectionObserver hasn't fired (anchor jumps, fast scrolling, tall full-page renders).
- **Why it matters:** The brand's signature "datum" visual looks completely broken on first paint and in mobile/tablet viewports.
- **Fix:** Remove `<DrawIn>` from `HeroDemo` in [hero-demo.tsx](/home/t3code/.t3/projects/newpinai/src/components/marketing/hero-demo.tsx#L141-L143) so the Hero rule is always 100% visible on load. In Section 2, keep the baseline and ticks visible at all times (`opacity: 1`, no `clipPath` hiding the ruler) and only animate the pink pin/fill from `$0` to `$20` when scrolled into view.

#### 2. Hero demo opens mid-stream with truncated text, missing 3rd point, and `–` placeholders
- **Where:** `home-1440-light/dark`, `home-768-light/dark`, `home-375-light/dark`
- **What is wrong:** The demo starts streaming from word 0 on mount (`WORD_MS = 38`). In initial renders/glances it says `"Three entries change behaviour for v2 clients."` but cuts off after only two entries (`"will stop receiving results■"` at `1440/768`, `"URLs will■"` mid-phrase at `375`), while the right margin displays `Tokens –`, `Cost –`, and `Remaining $20.0000 of $20.00`. Also, `"Our API changelog is attached (212,408 tokens)"` is plain text with no attachment indicator, and the `■` square sits only `2px` (`ml-0.5`) from the last word.
- **Why it matters:** PinAI's core pitch is exact cost math and 1M-token context. Showing `–` dashes, an untouched `$20.0000` balance, and an unfinished response that contradicts "Three entries" undermines product credibility.
- **Fix:** Render the first model (`GLM 5.3 Flash`) in its **completed** state on initial load (all 3 entries visible, `212,408 in / 1,184 out incl. reasoning`, `Cost $0.0325`, `Remaining $19.9675 of $20.00` with `− $0.0325`). Trigger word-by-word streaming only when the user switches to `DeepSeek V4.1 Flash` or clicks a subtle `Replay` button in the tab bar. Add a 1-line mono attachment strip (`api-changelog-v3.md · 212,408 tokens`) above the prompt, and widen cursor spacing to `ml-1`.

#### 3. Pricing "The credit math" table clips `"Per four weeks"` and `"≈ 160M"` / `"≈ 66M"` off-screen on mobile
- **Where:** `pricing-375-light`, `pricing-375-dark`
- **What is wrong:** The 4-column table in [pricing/page.tsx](/home/t3code/.t3/projects/newpinai/src/app/(marketing)/pricing/page.tsx#L45-L70) sets `min-w-[420px]`, which overflows the `343px` mobile content width. `"Per four weeks"` is sliced mid-word at the right edge (`"Pe..."` / `"we..."`) and `"≈ 160M"` / `"≈ 66M"` are truncated to `"≈"`. Meanwhile `"$0.50 / 1M"` and `"≈ 16.6M"` wrap awkwardly onto two lines.
- **Why it matters:** Key pricing figures become unreadable on a `375px` phone with zero visual cue that the table scrolls horizontally.
- **Fix:** Below `sm` (`640px`), render the 2 models as stacked key/value blocks (`GLM 5.3 Flash` and `DeepSeek V4.1 Flash`, each with 3 hairline rows: `Output price`, `Per $20`, `Per 4 weeks`) instead of a wide 4-column table; on `>= sm`, remove `min-w-[420px]` and apply `whitespace-nowrap` to all price/token cells so units never split across lines.

#### 4. Home and Pricing read like repetitive text wireframes with `192px` section gaps and empty right margins
- **Where:** `home-1440-light/dark`, `pricing-1440-light/dark`
- **What is wrong:** Every `<Section>` uses `py-16 lg:py-24` (`96px` top + `96px` bottom = `192px` of empty background between consecutive blocks). On `home-1440`, Sections 5 ("Custom harnesses") and 6 ("Questions")—and on `pricing-1440`, Sections 3–6 ("What is included", "What is not", "Early access", "Billing questions")—have **nothing** in `cols 9–12`, leaving the right third of the `1200px` canvas completely blank for over half of both pages. Below the Hero, `home-1440` has almost zero Datum visual rhythm or accent presence.
- **Why it matters:** Compared to `linear.app` or `vercel.com`, the lower 75% of the marketing pages feels sparse, under-designed, and padded out rather than dense with craft.
- **Fix:** Tighten `<Section>` vertical padding in [container.tsx](/home/t3code/.t3/projects/newpinai/src/components/marketing/container.tsx#L32) from `py-16 lg:py-24` to `py-12 lg:py-16` (`96–128px` gap). Populate every `cols 10–12` margin or switch full-width FAQ/list bands to a 2-column split (e.g., sticky `h2` in `cols 1–4` with `FaqList` in `cols 5–12`, and `"What is included"` + `"What is not"` side-by-side in `cols 1–6` and `cols 7–12` on `/pricing`).

#### 5. Auth pages have a ~650px dead vertical void on desktop, a heavy mono block on mobile, and no back/pricing navigation
- **Where:** `sign-in-*`, `sign-up-*`, `forgot-password-*` (`1440`, `768`, `375`, light & dark)
- **What is wrong:** On `1440px`, [auth-shell.tsx](/home/t3code/.t3/projects/newpinai/src/components/auth/auth-shell.tsx#L30-L52) pins `PinAI` at the top of the `320–400px` sidebar and pushes the 3-row fact table to the bottom (`lg:mt-auto`), leaving ~650px of empty sidebar space; the right pane is ~1040px wide with a `420px` left-aligned form floating in vast empty space. On `768px` and `375px`, the sidebar collapses into a 4-line mono banner (`$10 a month · $20 of credit...`) that adds ~150px above the form on every auth screen. There is no `Pricing` or `← Home` link (only the bare logo), and `sign-in` / `forgot-password` lack legal links.
- **Why it matters:** The sign-in/sign-up flow feels disconnected from the marketing site and visually unbalanced across viewports.
- **Fix:** In `AuthShell` (`lg`), remove `lg:mt-auto` so the plan summary sits `mt-12` under the logo, add a compact 3-step `"Early access activation"` list plus explicit `Home` / `Pricing` / `Terms` links at the bottom of the rail, and center the form container (`mx-auto`) in `<main>`. Below `lg`, compress the header summary to one line (`$10/mo · $20/wk · 2 models`) and show the early-access activation note only below the `Sign up` form.

---

### P2 — Should Fix

#### 6. Hero `"Two fast models. $10 a month."` breaks the `56px` price rule and leaves interior dead space
- **Where:** `home-1440-light/dark`, `home-768-light/dark`, `home-375-light/dark`
- **What is wrong:** `design-system.md` §3 specifies *"Display stops at 56 px. The price is the only thing ever set that large."* Here the entire `"Two fast models. $10 a month."` string is set at `type-display` (`56px`), giving the words and the price identical weight. Inside `HeroDemo` at `1440px`, ~60px of empty box space sits below the answer and ~100px below `Cost –` in the margin; on `1440px`, the left Hero column ends ~140px higher than the right column.
- **Fix:** Set `"Two fast models."` at `type-h1` (`40px`) and pull `$10` + `/ month` out as a `type-display` (`56px`) Datum anchor (or highlight `$10` on its own typographic line), tighten Hero padding to `pt-10 pb-12 lg:pt-16 lg:pb-16`, and trim `HeroDemo` bottom padding once the full 3-item response is rendered.

#### 7. `Receipt` has an upside-down price hierarchy, `560px` width mismatch, and squeezed dotted leaders on `375px`
- **Where:** `home-1440/768/375`, `pricing-1440/768/375` (light & dark)
- **What is wrong:** In [receipt.tsx](/home/t3code/.t3/projects/newpinai/src/components/marketing/receipt.tsx#L17-L34), the label `PinAI plan` (`type-h3`, `20px`) is larger than `$10.00 / month` (`15px`), inverting the hierarchy. On `1440px`, `max-w-[560px]` makes the Receipt 220px narrower than the `cols 1–8` (`~780px`) `ModelTable` directly above it. On `375px`, `"Payment"` + `"Not collected online yet"` squeezes the dotted leader down to an ~8px stub, and `"Does not roll / over."` leaves `"over."` orphaned on line 3.
- **Fix:** Enlarge `$10.00 / month` to `22px` semi-bold mono (`text-fg`) while keeping `PinAI plan` at `16px` medium. Allow `Receipt` to fill `cols 1–8` (`w-full max-w-[680px]` or match `ModelTable` width on `/pricing`). Below `sm`, hide the dotted leader on multi-word rows (`hidden sm:block` with `justify-between`) and tighten the credit note to `"Renewed every 7 days. Unused credit does not roll over."`

#### 8. `ModelTable` splits `"Mistral AI"` across two lines at `375px` and spreads sparse rows too wide at `1440px`
- **Where:** `home-1440/768/375` (light & dark)
- **What is wrong:** In [model-table.tsx](/home/t3code/.t3/projects/newpinai/src/components/marketing/model-table.tsx#L22-L48), `w-[38%]` on the first column at `375px` leaves narrow model columns that wrap `"Hosted by"` -> `"Mistral / AI"`, `"GLM 5.3 / Flash"`, and `"DeepSeek / V4.1 Flash"`. At `1440px`, the 3-column table spans `~780px`, creating ~220px gaps between short cells like `Z.ai` and `DeepSeek`.
- **Fix:** Set `whitespace-nowrap` on short values (`Mistral AI`, `1M tokens`, `$0.15`, `$0.50`, `≈ 40M`, `≈ 16.6M`) and use `w-[42%] sm:w-[38%]` with tighter mobile padding (`pr-3`). On `1440px`, align the numeric/spec columns with explicit column widths (`w-[34%] w-[33%] w-[33%]`) or add subtle row hover/column dividers so cells don't float across a 780px span.

#### 9. Overuse of `Commit Mono` for multi-line English prose violates the Datum typography spec
- **Where:** `home-*`, `pricing-*`, `sign-in-*`, `sign-up-*`, `forgot-password-*`
- **What is wrong:** `design-system.md` §3 restricts Commit Mono to code and machine-counted values (dollars, tokens, dates, IDs, model IDs). Currently, entire prose sentences in `<Notes>` (`container.tsx`), `m.hero.earlyAccess`, `AuthShell` notes, and non-numeric cells in `ModelTable` (`"Z.ai"`, `"Mistral AI"`, `"Optional"`) are set in `font-mono`.
- **Why it matters:** Monospace prose at `13px` is slower to scan and dilutes the visual pop where real figures (`$0.15`, `212,408`, `≈ 40M`) should stand out.
- **Fix:** Switch `<Notes>` and `earlyAccess` / `AuthShell` helper sentences to `font-sans text-[13px] leading-[1.5] text-fg-3`, wrapping only inline metrics (`$10`, `$20`, `7 days`) in `font-mono`. In `ModelTable`, apply `font-mono` only to `Context window`, `Input`, `Output`, and `Output tokens covered`, keeping `Developed by`, `Hosted by`, and `Reasoning mode` in `font-sans`.

#### 10. Pricing page stacks four sparse text-only sections and pushes the CTA below the mobile fold
- **Where:** `pricing-1440/768/375` (light & dark)
- **What is wrong:** Below the `Receipt` and `"The credit math"`, `/pricing` stacks `"What is included"` (3 lines), `"What is not"` (3 lines), `"Early access"` (1 short 3-line paragraph), and `"Billing questions"` (5 Q&As), each padded by `py-16 lg:py-24`. `"Early access"` sits alone in a ~250px-tall empty band. Meanwhile, on `375px` and `768px`, `Create account` sits *below* the Receipt (~650px down), outside the initial viewport.
- **Fix:** Merge `"What is included"` and `"What is not"` into one 2-column comparison section (`cols 1–4` Included / `cols 5–8` Not included), move `"Early access"` into its `cols 10–12` margin note, and place `Create account` directly above or inside the bottom bar of `Receipt` so the primary CTA is visible above the fold on `375px` and `768px`.

#### 11. `404` (`nope-*`) drops site navigation, footer, `ThemeToggle`, Datum margin, and links signed-out users to `/chat`
- **Where:** `nope-1440/768/375` (light & dark)
- **What is wrong:** [not-found.tsx](/home/t3code/.t3/projects/newpinai/src/app/not-found.tsx#L8-L32) renders only `<Logo />` in the header (no nav links, no `ThemeToggle`), no footer, no right-margin note, and sets `"Nothing at this address."` in `type-display` (`56px`, violating the price-only 56px rule). Its secondary `"Open chat"` button links to `/chat`, which redirects signed-out visitors to `/sign-in`.
- **Fix:** Reuse `SiteHeader` and `SiteFooter` (or add `ThemeToggle` + `Pricing`/`Sign in` links to the header), change the heading from `type-display` to `type-h1` (`40px`), place a margin note (`"HTTP 404 — no route at this path"`) in `cols 10–12`, and change `"Open chat"` to `"See pricing"` when the user is signed out.

#### 12. `Terms` page drops the Datum margin, omits `StatusText` dot, and wraps ISO date `2026-11-24` mid-string on `375px`
- **Where:** `terms-1440/768/375` (light & dark)
- **What is wrong:** [legal-page.tsx](/home/t3code/.t3/projects/newpinai/src/components/marketing/legal-page.tsx#L9-L32) leaves `cols 9–12` completely empty at `1440px`. `"Draft — early access"` uses plain amber text instead of `<StatusText tone="warn">` (which has the 6px square dot used on `Receipt` and `Custom harnesses`). At `375px`, `"Draft — early access · Last updated 2026-11-24"` wraps between `"2026-"` and `"11-24"`.
- **Fix:** Add a sticky section index + summary note in `cols 10–12` (`lg:sticky lg:top-24`), render `"Draft — early access"` with `<StatusText tone="warn">`, and wrap `"Last updated 2026-11-24"` in `whitespace-nowrap` (stacking onto a clean second line at `375px`).

#### 13. Dark mode hairlines, dotted leaders, and active `ThemeToggle` have weak contrast
- **Where:** All `*-dark.png` screenshots
- **What is wrong:** On `#0E1011` (`--bg`) and `#15181A` (`--surface`), `--line` (`#2C3134`) is too subtle: in `home-1440-dark` and `pricing-1440-dark`, the dotted leaders and dashed dividers inside `Receipt` nearly vanish, and the `HeroDemo` pane border barely separates from the page. In `ThemeToggle`, the active `System` icon (`bg-surface-2`, `#1E2224`) is barely distinguishable from inactive icons.
- **Fix:** Nudge dark `--line` in [globals.css](/home/t3code/.t3/projects/newpinai/src/app/globals.css#L64-L65) from `#2c3134` to `#343a3e` and `--line-strong` from `#444b4f` to `#525a5f`. Add `border border-line` to the active button in [theme-toggle.tsx](/home/t3code/.t3/projects/newpinai/src/components/theme/theme-toggle.tsx#L42) so the selected theme state is unmistakable in dark mode.

#### 14. Auth `Input` removes focus outline while `autoFocus` illuminates pink borders next to competing pink links
- **Where:** `sign-in-*`, `sign-up-*`, `forgot-password-*` (`1440`, `768`, `375`, light & dark)
- **What is wrong:** [input.tsx](/home/t3code/.t3/projects/newpinai/src/components/ui/input.tsx#L6) sets `focus-visible:border-accent focus-visible:outline-none`, violating `design-system.md` §7 (`"focus-visible: 2 px accent outline, 2 px offset. Never remove focus styles"`). Simultaneously, `autoFocus` makes the first field glow bright pink on initial page load alongside pink `"Forgot your password?"`, pink `"Create one"`, and the full-width pink CTA button—putting 3–4 pink focal points in one narrow column.
- **Fix:** Restore `focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-0` on `Input` (removing `focus-visible:outline-none`), drop `autoFocus` on `< md` touch viewports, and style secondary auth links (`Forgot your password?`, `Create one`) as `text-fg underline decoration-line-strong hover:text-accent` so the primary CTA remains the single loud accent element.

#### 15. Copy & voice: triple-repeated early-access disclaimer, defensive harness copy, and `$20.0000` balance formatting
- **Where:** `home-*`, `pricing-*`, `terms-*`
- **What is wrong:** `"Early access. Plans are activated by the PinAI team; no card is collected."` appears 3 times on `/` (Hero, Receipt, FAQ) and twice on `/pricing`. In `"Custom harnesses"`, `"This page will say so plainly until that changes"` breaks the fourth wall defensively. In `HeroDemo`, `"Remaining $20.0000 of $20.00"` formats a whole-dollar balance to 4 decimal places like raw debug output, and `terms` notes `"Contact details will be published here..."` without any support email during manual early-access onboarding.
- **Fix:** Fold `"Custom harnesses"` into a concise 2-sentence note inside the Plan section rather than its own ~300px band, remove the redundant `"This page will say so plainly..."` sentence, keep the early-access notice in the Hero + Payment FAQ only, format whole-dollar rule readouts as `$20.00` (4 decimals only when fractional/sub-dollar, e.g. `$19.9675`), and add an early-access contact email to `/terms` and the footer.

---

### P3 — Nice to Have

#### 16. `SiteHeader` hides nav links and CTA behind a hamburger at `768px` and lacks active-route state
- **Where:** `home-768`, `pricing-768`, `terms-768`, `pricing-1440`, `terms-1440`
- **What is wrong:** [site-header.tsx](/home/t3code/.t3/projects/newpinai/src/components/marketing/site-header.tsx#L25-L33) hides all 3 links (`Models`, `Pricing`, `FAQ`) and `Sign in` / `Create account` until `lg` (`1024px`), leaving a 700px empty bar at `768px` with only a hamburger icon. On `pricing-1440` and `terms-1440`, the active nav item has no visual indicator.
- **Fix:** Show the inline nav and CTAs from `md` (`768px`) up with `gap-4 md:flex`, and mark the current route with `text-fg` plus a `4px` `bg-accent` indicator dot or bottom border.

#### 17. Inline secondary CTAs (`See pricing`, `Full pricing details`) look like bare links beside `44px` primary buttons
- **Where:** `home-1440`, `home-768`, `home-375`
- **What is wrong:** The `15px` underlined pink text links next to `44px`-tall `Create account` buttons feel visually underweighted and create an uneven two-pink-elements-side-by-side grouping.
- **Fix:** Make `"See pricing"` a `buttonClasses("secondary", "lg")` hairline button in the Hero, and style `"Full pricing details →"` as `text-fg font-medium hover:text-accent no-underline` with a `16px` Phosphor `ArrowRight`.

#### 18. `HeroDemo` tab bar leaves 60% empty horizontal space and mobile margin `<dl>` is vertically tall
- **Where:** `home-1440`, `home-768`, `home-375`
- **What is wrong:** The `HeroDemo` tab strip has two tabs on the left and ~60% blank border across the right. On `375px`, the 4 margin rows (`Turn`, `Model`, `Tokens`, `Cost`) stack in a single 2-column list that pushes the `CreditRule` further down.
- **Fix:** Add a right-aligned mono metadata pill/label in the tab bar (`hidden sm:flex items-center pr-4 font-mono text-[11px] text-fg-3`: `1M context · live cost`), and render the mobile (`< sm`) margin `<dl>` as a compact 2×2 grid (`grid-cols-2 gap-3`).

#### 19. Numeric columns in Pricing `"The credit math"` table are left-aligned
- **Where:** `pricing-1440`, `pricing-768`
- **What is wrong:** `Output price`, `Per $20`, and `Per four weeks` are left-aligned (`text-left`), reducing scannability of `tabular-nums` figures (`$0.50 / 1M` vs `$1.20 / 1M`, `≈ 40M` vs `≈ 16.6M`).
- **Fix:** Right-align (`text-right`) the three numeric columns on `>= sm` while keeping `Model` left-aligned.

#### 20. Footer vertical bloat on `375px` and tight column-label spacing on `1440px`
- **Where:** `home-375`, `pricing-375`, `terms-375`, `home-1440`
- **What is wrong:** At `375px`, `gap-y-10` + `mt-12` stretches the footer to ~420px for just 5 links and 3 theme buttons. At `1440px`, `Product` and `Legal` headings sit only `8px` (`mt-2`) above their first link.
- **Fix:** Tighten mobile footer spacing (`gap-y-6`, `mt-8` above copyright) and increase heading-to-list margin from `mt-2` to `mt-3`.

---

## 4 Bold, Buildable Personality Ideas (Within Datum, Zero Banned Clichés)

1. **Interactive "Spend-to-Pin" Workload Gauge in Section 2 (`Twenty dollars, every week`)**  
   Turn the Section 2 `CreditRule` into a live ruler with 4 crisp `2px`-radius workload preset buttons (`"1× 200k-token code review"`, `"40× DeepSeek reasoning turns"`, `"150× GLM quick edits"`, `"Reset ($20.00)"`). Clicking any preset smoothly slides the pink pin (`320ms`), shades the spent span on the ruler, and updates the exact dollar/token breakdown in `Commit Mono`—turning a static explanation into a tangible survey instrument without a single chart library, gradient, or fake metric.

2. **Side-by-Side Dual-Model Hero Diff (`Compare on this prompt`)**  
   Instead of hiding `DeepSeek V4.1 Flash` behind an inactive tab, add a `"Compare"` toggle in the `HeroDemo` tab bar that splits the preview pane into two hairline-divided columns on desktop—showing **GLM 5.3 Flash (`$0.0325`)** vs **DeepSeek V4.1 Flash (`$0.0653`)** answering the exact same attached `api-changelog-v3.md (212,408 tokens)` prompt with live per-turn cost deltas. This instantly makes the "two fast models, metered at API cost" positioning unmistakable in the first 3 seconds.

3. **Survey-Sheet Section Coordinates & Margin Crosshairs**  
   Lean into `design-system.md`'s *"survey sheet: flat, exact, annotated in the margin"* thesis: prefix each landing and pricing section with a quiet mono datum index at the top of `cols 10–12` (`01 / ALLOWANCE`, `02 / MODELS`, `03 / PLAN`, `04 / QUESTIONS`) and place subtle `9px` CSS `+` hairlines where the `cols 9/10` vertical margin rule meets each horizontal `<Section>` border. It adds Linear/Teenage Engineering-grade structural personality using only 1px lines and mono text.

4. **Make the Pricing Receipt a Full-Width Ledger with a Live Weekly Output Stepper**  
   Promote the `Receipt` on `/pricing` from a narrow `560px` box into a full `cols 1–8` itemized ledger anchored by `$10.00` in `56px` (`type-display`). Directly inside the ledger's bottom drawer, include a compact segmented usage stepper (`Light · 5M tok/wk` / `Steady · 15M tok/wk` / `Heavy · 35M tok/wk`) that shows the exact weekly spend for GLM vs DeepSeek against the `$20.00` allowance on a compact `CreditRule`.
