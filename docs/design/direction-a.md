# Direction A — "Datum"

A datum is the fixed point a surveyor measures everything else from. PinAI's offer is a measurement ($10 a month, $20 a week, two models), so the brand behaves like a survey sheet: flat, exact, annotated in the margin, with one fluorescent mark showing where you are. The pin metaphor is used literally and once per screen: a single pink marker fixes the value that matters, and nothing else is allowed to shout.

## References

Homepages were fetched on 2026-11-24; fonts and colours below were read from the served HTML/CSS, layout from the page structure.

- **linear.app** — Inter Variable on #08090A, and the hero is a real issue view (ID, activity feed, properties panel) rather than an illustration. Sections are numbered like figures, which makes marketing read as documentation.
- **raycast.com** — A full keyboard built from HTML keys carries the feature callouts, so the demo is the input device itself. One red (#FF6363) on black and white.
- **resend.com** — Inter plus Commit Mono over a palette that is almost entirely greys; code is the hero image. Restraint makes the product look finished.
- **stripe.com** — Product is shown as working fragments (card form, risk score, usage-billed plan) placed in a bento, each a small true UI. Large numerals with small captions carry the hierarchy.
- **vercel.com** — Near-monochrome (#FAFAFA / #252525) with a runnable command (`vercel deploy`) as proof. Very little copy per section.
- **teenage.engineering** — Univers Thin on a grey ground (#F1F2F2) with one red; dense tiles and tiny lowercase technical labels. Proof that density and a single loud colour read as confidence.

Taken from these: real UI as the only imagery, one hue, figures over adjectives. Rejected: the black-site default that four of the six share.

## Colour

One accent: survey pink, the colour of marking flags. Neutrals are a cool grey-green drafting-film tone, not cream and not pure black. Ratios are against background / surface-1.

| Token | Light | Dark |
|---|---|---|
| background | #F3F4F1 | #0E1011 |
| surface-1 (panes, inputs) | #FFFFFF | #15181A |
| surface-2 (hover, selected, code) | #E8EAE5 | #1E2224 |
| text-1 | #14171A (16.3) | #ECEEEA (16.3) |
| text-2 | #4A5157 (7.3) | #A9B0AE (8.6) |
| text-3 | #5F666C (5.3) | #8A9290 (6.0) |
| border | #CDD1CB | #2C3134 |
| accent | #C2105C (5.4 / 6.0) | #FF5C9F (6.6 / 6.2) |
| accent-contrast | #FFFFFF (6.0 on accent) | #1A0610 (6.8 on accent) |
| success | #176C40 (5.8) | #4CC38A (8.6) |
| warn | #8A5A00 (5.4) | #E0A92E (9.0) |
| danger | #B93A0E (5.2) | #FF7A4D (7.4) |

Accent covers under 3% of any screen: the pin, the primary button, links, focus ring. Danger is orange-leaning to stay distinct from pink, and always carries a text label. No gradients, no tints of accent as backgrounds.

## Typography

- **Archivo Variable** (OFL 1.1, Google Fonts / `@fontsource-variable/archivo`) for display and UI. Its width axis (62–125) does the work a second family usually does: display is set narrow (wdth 85, wght 600), UI at normal width (wdth 100, wght 400/500).
- **Commit Mono** (OFL 1.1, `@fontsource/commit-mono`) for code and for anything the machine counted: dollars, tokens, timestamps, IDs. Mono is never used for decorative uppercase labels.

| Role | Size | Line height | Tracking | Setting |
|---|---|---|---|---|
| Display | 56px / 3.5rem | 1.05 | -0.02em | wdth 85, 600 |
| H1 | 40 / 2.5 | 1.1 | -0.015em | wdth 85, 600 |
| H2 | 28 / 1.75 | 1.2 | -0.01em | wdth 90, 600 |
| H3 | 20 / 1.25 | 1.3 | 0 | wdth 100, 600 |
| Body (marketing, chat) | 16 / 1 | 1.6 | 0 | 400, measure 68ch |
| UI | 14 / 0.875 | 1.45 | 0 | 400/500 |
| Small | 12 / 0.75 | 1.4 | 0.01em | 500 |
| Mono | 13 / 0.8125 | 1.5 | 0 | tabular |

Display stops at 56px. The price is the only thing ever set that large.

## Logo

Wordmark "PinAI" in Archivo wdth 85, wght 700, text-1. The dot of the lowercase i is replaced by an accent circle 1.5× the stem width, and the stem drops 12% below the baseline: the i is the pin. The capital I at the end has no dot, so the mark reads pin, then AI. Icon alone: `<circle cx="12" cy="7" r="4"/>` in accent plus `<rect x="11" y="10" width="2" height="12"/>` in text-1 on a square ground. No container shape, no rounded tile.

## Layout, spacing, radius, borders

- 12-column grid, 1200px max, 24px gutters. Everything is left-aligned; content sits in columns 1–8 and columns 10–12 are the **margin**, reserved for annotations. That margin recurs on every surface and is the brand's structural signature.
- Spacing: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
- Radius: 0 on panes, tables, code blocks, dialogs. 2px on buttons and inputs. Full circle only on the pin.
- Borders: 1px hairlines only where they divide data (table rows, pane edges). A group that spacing can hold gets no box.
- Shadows: none. Menus and dialogs sit on surface-1 with a border; dialogs dim the page with a flat 40% scrim.

## Icons

Phosphor, Regular weight (MIT), at 16px and 20px, which renders as a 1–1.25px stroke. Text labels come first; an icon appears alone only for universal actions (copy, close, send).

## Motion

- Durations: 90ms (hover, press), 160ms (state change, menu), 240ms (pane open), 320ms (the pin moving). Nothing longer.
- Easing: `cubic-bezier(0.2, 0, 0, 1)` to enter and move, `cubic-bezier(0.4, 0, 1, 1)` to exit.
- Animates: the pin sliding to a new value, panes opening, menus, focus rings.
- Never: scroll-triggered reveals, parallax, hover lift, shimmer skeletons (use static surface-2 blocks), number count-ups, looping background motion.
- Page transitions: none on marketing. In the app, the content region cross-fades at 90ms with no translation.
- Streaming: text appends in whole words with no per-token fade. A solid accent square, 0.55em, sits at the insertion point and does not blink. When the stream ends the square is removed and the margin figures for that turn (tokens, cost) resolve from "–" to values.
- `prefers-reduced-motion`: all durations 0, the pin jumps.

## Landing

**Hero.** Left, columns 1–5: the headline "Two fast models. $10 a month." in Display, then one sentence: "$20 of usage credit, renewed every week. DeepSeek V4.1 Flash and GLM 5.3 Flash." One primary button, one text link to pricing. Right, columns 6–12: the actual chat component at real size, with no browser chrome and no tilt. Under it runs the **credit rule**: a horizontal ruler with 20 ticks labelled $0 to $20 and the pink pin at $20.00. The demo plays once on load: a prompt is typed, the answer streams, and on completion the turn's cost appears in the margin while the pin slides left by exactly that amount. It then stops. A model toggle above the demo replays it with the other model. Costs shown must come from real pricing; no invented figures.

**Sequence.**
1. Hero.
2. The week: the credit rule at full width, annotated in the margin with the reset day and what happens at $0.
3. The two models: a two-column spec table (context, speed, price per million tokens), not cards.
4. Pricing: one plan, set as a receipt-style table.
5. Custom harnesses: a short paragraph marked "Not available yet", with an email field. No mock-ups of something that does not exist.
6. Questions: plain list, answers visible, no accordions.
7. Footer.

## Chat signature: the ledger

- No bubbles, no avatars, no centred column. The transcript is a left-aligned document; each prompt is set in wght 600 with a hairline above it, the answer follows as body text.
- The margin column holds, per turn, in mono: turn number, model, tokens, cost. Money is visible as you spend it.
- The credit rule is docked along the top of the app, always visible, with the pin at the remaining balance.
- A thin vertical rail on the far right maps the conversation: one tick per turn, a pink pin for each message the user has pinned. Clicking jumps there. (Pinning is a proposed feature; without it the rail still navigates.)
- The model choice is a two-segment text switch in the composer, since there are only two. The composer is a square-cornered field spanning the text column and shows an estimated cost before sending.
- The conversation list is dense text with dates in mono, no icons.

## Admin: five rules

1. Tables, not card grids. A KPI is a row with a figure in mono, never a tile.
2. One pin per view: accent marks the single row or value needing attention; status uses the success, warn and danger text colours with a word.
3. Charts are 1px lines or solid text-2 bars on background, with direct labels, no legends, no area fills; only the current period is accent.
4. Same margin column: row detail and audit notes open in the margin, not in modals.
5. Density over decoration: 32px rows, 14px UI text, right-aligned tabular mono figures, no empty-state illustrations.
