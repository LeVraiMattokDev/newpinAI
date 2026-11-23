# PinAI design system — "Datum"

Source of truth for every surface (marketing, app, account, admin). Synthesised from the two
independent proposals in `direction-a.md` and `direction-b.md`, which converged on the same idea.

> A datum is the fixed point a surveyor measures everything else from. PinAI sells a measurement —
> $10 a month, $20 of credit a week, two models — so the brand behaves like a survey sheet: flat,
> exact, annotated in the margin, with **one** pink mark showing where you are.

## 1. Principles

1. **Real UI is the only imagery.** No illustrations, no orbs, no sparkles, no stock AI art.
2. **One loud thing per view.** The accent marks the single value or action that matters (the pin, the
   primary button, the focus ring, links). Under 3 % of any screen.
3. **Figures over adjectives.** Prices, tokens, dates and costs are shown precisely, in mono.
4. **Spacing groups, hairlines divide data.** No box where whitespace can hold a group.
5. **Quiet motion.** Things move only when state changes. Nothing loops, nothing lifts on hover.

## 2. Colour tokens

Defined in `src/app/globals.css` as CSS variables and exposed to Tailwind as `bg-bg`, `text-fg`,
`text-fg-2`, `border-line`, `bg-accent`, etc. Never hard-code hex values in components.

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | #F3F4F1 | #0E1011 | page background |
| `surface` | #FFFFFF | #15181A | panes, inputs, menus, dialogs |
| `surface-2` | #E8EAE5 | #1E2224 | hover, selected, code, skeleton |
| `fg` | #14171A | #ECEEEA | primary text |
| `fg-2` | #4A5157 | #A9B0AE | secondary text |
| `fg-3` | #5F666C | #8A9290 | tertiary / meta (still ≥ 4.5:1) |
| `line` | #CDD1CB | #2C3134 | hairlines |
| `line-strong` | #A9AFA8 | #444B4F | input borders, focus-adjacent |
| `accent` | #C2105C | #FF5C9F | the pin, primary action, links, focus |
| `accent-fg` | #FFFFFF | #1A0610 | text on accent |
| `accent-soft` | rgba(194,16,92,.08) | rgba(255,92,159,.10) | *only* the active row marker / selection |
| `success` | #176C40 | #4CC38A | always with a word |
| `warn` | #8A5A00 | #E0A92E | always with a word |
| `danger` | #B93A0E | #FF7A4D | always with a word (orange-leaning, distinct from pink) |

No gradients. No tinted accent backgrounds except `accent-soft` for a single selection state.
Text selection uses `accent` at 22 % alpha.

## 3. Typography

- **Archivo** (variable, OFL, via `next/font/google`, axes `wght` + `wdth`) for display and UI.
  The width axis replaces a second family: display is set narrow (`font-stretch: 85%`), UI at 100 %.
- **Commit Mono** (OFL, self-hosted from `@fontsource/commit-mono`) for code and for anything the machine
  counted: dollars, tokens, timestamps, IDs, model identifiers. Never for decorative uppercase labels.

| Class | Size / line-height | Tracking | Setting |
|---|---|---|---|
| `type-display` | 56 / 1.05 (40 on mobile) | -0.02em | stretch 85 %, 600 |
| `type-h1` | 40 / 1.1 (32 mobile) | -0.015em | stretch 85 %, 600 |
| `type-h2` | 28 / 1.2 (24 mobile) | -0.01em | stretch 90 %, 600 |
| `type-h3` | 20 / 1.3 | 0 | 600 |
| body | 16 / 1.6 | 0 | 400, measure ≤ 68ch |
| ui (default in app) | 14 / 1.45 | 0 | 400 / 500 |
| `type-small` | 12 / 1.4 | 0.01em | 500 |
| `font-mono` | 13 / 1.5 | 0 | `tabular-nums` |

Display stops at 56 px. The price is the only thing ever set that large.

## 4. Logo

Wordmark "PinAI" in Archivo stretch 85 %, weight 700. The dot of the lowercase **i** is an accent circle,
1.5× the stem width; the stem drops below the baseline — the i *is* the pin. Component:
`src/components/brand/logo.tsx` (`<Logo />`, `<LogoMark />`). Never put the mark in a rounded tile.

## 5. Layout, spacing, radius, borders, elevation

- Spacing scale (px): 4, 8, 12, 16, 24, 32, 48, 64, 96, 128 (Tailwind default steps 1,2,3,4,6,8,12,16,24,32).
- Marketing grid: 12 columns, max 1200 px, 24 px gutters, left-aligned. Columns 1–8 hold content;
  columns 10–12 are **the margin**, reserved for annotations (figures, notes, footnotes). The margin is the
  structural signature and recurs on every surface. Below 1024 px margin notes collapse inline under their
  block, in `fg-3` mono.
- Radius: **0** on panes, tables, code blocks, dialogs, menus. **2 px** on buttons, inputs, chips.
  Full circle only for the pin.
- Borders: 1 px hairlines (`line`) only where they divide data — table rows, pane edges, the top rule of a
  turn. A group that spacing can hold gets no box.
- Elevation: no shadows, ever, except menus/popovers which get a 1 px `line` border plus
  `0 8px 24px -12px rgb(0 0 0 / .18)` so they separate from content. Dialog scrim: flat 40 % `bg` of the
  opposite tone.

## 6. Iconography

Phosphor (`@phosphor-icons/react`, MIT), **Regular** weight, 16 px in UI and 20 px in navigation.
Text labels come first; an icon is used alone only for universal actions (copy, close, send, stop, menu),
and then always with an `aria-label` and a tooltip. No emoji anywhere.

## 7. Components (in `src/components/ui`)

`Button` (variants `primary` accent-filled, `secondary` hairline, `ghost`, `danger`; sizes `sm` 28 px,
`md` 36 px, `lg` 44 px), `Input`, `Textarea`, `Label`, `Field` (label + hint + error), `Switch`,
`SegmentedControl`, `Menu` (dropdown), `Dialog`, `Tooltip`, `Kbd`, `Spinner`, `Skeleton` (static
`surface-2` block — no shimmer), `Table` primitives, `StatusText` (coloured word with a 6 px square dot),
`CreditRule` (the ruler with the pin). Pages compose these; they do not restyle them ad hoc.

Interactive states, everywhere:
- hover: background `surface-2` *or* text `fg` from `fg-2` — never both, never movement;
- active/pressed: 1 px inset feel via `translate-y-px` only on buttons (90 ms);
- focus-visible: 2 px `accent` outline, 2 px offset. Never remove focus styles;
- disabled: 45 % opacity, `cursor-not-allowed`;
- loading: label stays, a 12 px spinner replaces the leading icon; width does not jump.

## 8. Motion

- Durations: 90 ms (hover, press), 160 ms (state change, menu open), 240 ms (pane/drawer open),
  320 ms (the pin moving). Nothing longer, except the one-time hero replay.
- Easing: enter/move `cubic-bezier(0.2, 0, 0, 1)` (`--ease-out`); exit `cubic-bezier(0.4, 0, 1, 1)`
  (`--ease-in`). No springs with visible overshoot.
- Animates: the pin, panes/drawers, menus and dialogs (opacity + 4 px translate), focus rings,
  route content cross-fade in the app (opacity only, 120 ms), theme change (View Transition cross-fade
  160 ms).
- Never: parallax, hover lift, shimmer skeletons, count-up numbers, looping background motion,
  staggered reveal of every section. Scroll reveals are allowed **once** on the landing page where they
  carry meaning (the credit rule draws its ticks when it enters the viewport).
- Streaming: text appends in whole words, no per-token fade. A solid accent square (0.55 em) sits at the
  insertion point and does not blink. When the stream ends it disappears and the turn's margin figures
  (tokens, cost) resolve from "–" to values.
- `prefers-reduced-motion: reduce` → durations 0, the pin jumps, no View Transition.

## 9. Responsive rules

Breakpoints (Tailwind): `sm` 640, `md` 768, `lg` 1024, `xl` 1280. Test at 320, 375, 390, 430, 768, 1024,
1440, 1920. No horizontal scrolling at any width (tables scroll inside their own container).
Side gutters: 16 px < 640, 24 px ≥ 640, 32 px ≥ 1024. Touch targets ≥ 40 px on touch layouts.
In the app below `lg`, the conversation list becomes a drawer; the margin column becomes an inline meta
line under each turn; the composer stays docked to the bottom with `env(safe-area-inset-bottom)`.

## 10. Voice

Plain, specific, short. Say what happens and what it costs. No "unleash", "supercharge", "revolutionary",
"seamless", "cutting-edge", no exclamation marks. Never invent numbers, users, testimonials or partners.
Anything not yet available is labelled **Not available yet** — never implied.
