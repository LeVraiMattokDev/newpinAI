# PinAI Design Direction B — Datum Pin

## Concept & Rationale

**Datum Pin** treats AI model access as a calibrated drafting instrument rather than an ambient sci-fi toy. Like a physical drafting pin fixing paper to a board, "pin" here means precision: locking a model, prompt, or weekly credit ceiling to an exact coordinate on a clean sheet. Warm archival paper (`#F6F4EF`), `1px` architectural hairlines, and one Signal Vermilion datum hue unify the marketing site, chat workbench, account ledger, and admin console—rejecting dark-mode purple SaaS clichés.

## Reference Audit

- **raycast.com**: Near-black ground (`#07080A`), tight `64px/70.4px` Inter headings, neutral `#E6E6E6` buttons, and a `1184×720` UI frame proving real keyboard workflows.
- **apple.com**: Alternating `#FFFFFF` and dark bands with `SF Pro Display` (`56px/60px`, `-0.28px` tracking) and two-button `#0071E3` pairs letting product visuals carry weight.
- **framer.com**: High-contrast `#000000` canvas, `GT Walsheim Medium` (`54px/54px`, `-2.16px` tracking), crisp white primary buttons (`8px` radius), and live UI demos without decorative filler.
- **cursor.com**: Warm alabaster paper (`#F7F7F4`) and charcoal ink (`#26251E`) with `CursorGothic` at a restrained `26px` H1 (`32.5px` line-height), proving sharp developer tools skip oversized hero type.
- **lusion.co**: Clean white editorial framing (`Aeonik` `32px/35.2px`) around full-viewport canvases (`1280×800`), showing how restrained chrome amplifies one focal kinetic element.
- **mobbin.com**: Stark `#141414` ink on `#FFFFFF` with variable `Saans` (`80px/80px`, `-0.6px` tracking) and flat `0px`-radius navigation links so the library speaks immediately.
- **teenage.engineering**: Monospaced industrial utilitarianism (`te-20` `16px/24px` nav, `#0F0E12` footer, `#B2B2B2` flat triggers) where hardware specs and grid alignment replace marketing fluff.
- **ia.net**: Daylight `#F9F9F9` paper (`#1A1A1A` ink) alternating with night bands (`#DEDEDE` ink), pairing `-0.855px` display tracking (`57px`) with `30px` reading line-height and `2px` hairlines.

## Color System

One accent hue (**Signal Vermilion**, ~12°). Every text and accent pair passes **>= 4.5:1** WCAG AA across `bg`, `surface-1`, and `surface-2`.

| Token | Light | Dark | Role (Contrast) |
|---|---|---|---|
| `bg` | `#F6F4EF` | `#121210` | Archival paper / anodized slate |
| `surface-1` | `#FFFFFF` | `#1B1B18` | Primary pane & transcript |
| `surface-2` | `#EAE6DC` | `#242420` | Recessed rail, table header, well |
| `text-1` | `#161614` | `#F2EFE9` | Headings & copy (14.5–18.1:1) |
| `text-2` | `#4E4C46` | `#B2AEA4` | Labels & metadata (6.9–8.6:1) |
| `text-3` | `#625F57` | `#949087` | Captions & timestamps (4.89–6.38:1) |
| `border` | `#D6D1C6` | `#302F2A` | `1px` architectural hairlines |
| `accent` | `#B83212` | `#F2613D` | CTAs, active pin, focus (4.81–5.99:1) |
| `accent-contrast` | `#FFFFFF` | `#121210` | Ink on `accent` (5.99:1 / 5.85:1) |
| `success` | `#176642` | `#48C78E` | Credit healthy / 200 OK (5.59–8.78:1) |
| `warn` | `#854D00` | `#E8A838` | >80% weekly credit used (5.51–9.01:1) |
| `danger` | `#9E1B32` | `#F46A7E` | Cap reached / error (5.35–7.90:1) |

## Typography

All three families are free on Google Fonts & Fontsource under **SIL Open Font License 1.1**:
- **Display — `Newsreader`** (`@fontsource/newsreader`): Optical-size editorial serif for marketing statements, lending quiet authority without hype banners.
- **UI & Chat — `IBM Plex Sans`** (`@fontsource/ibm-plex-sans`): Neutral grotesque with open apertures for chat prose, forms, and admin tables.
- **Mono — `IBM Plex Mono`** (`@fontsource/ibm-plex-mono`, `tabular-nums`): Model IDs (`deepseek-v4.1-flash`, `glm-5.3-flash`), `$10/mo`, `$20.00/wk` meters, latency, and code.

| Role | Family | Size / Line-Height | Tracking | Weight |
|---|---|---|---|---|
| `display-xl` | Newsreader | `48px / 52px` | `-0.025em` | `500` |
| `display-lg` | Newsreader | `34px / 38px` | `-0.02em` | `500` |
| `heading-md` | IBM Plex Sans | `20px / 26px` | `-0.015em` | `600` |
| `body-lg` | IBM Plex Sans | `16px / 25px` | `0em` | `400` |
| `body-sm` | IBM Plex Sans | `14px / 20px` | `0em` | `400/500` |
| `mono-data` | IBM Plex Mono | `13px / 18px` | `0em` | `400/500` |
| `label-xs` | IBM Plex Mono | `11px / 14px` | `+0.06em` | `500` caps |

## Logo & Wordmark (SVG)

Buildable in **4 SVG primitives** on a `24×24` integer grid: a `1px` baseline at `y=20`, a `1.5px` stem from `(12, 9)` to `(12, 20)` in `currentColor`, a `4px`-radius Signal Vermilion pinhead at `(12, 7)`, and a `1px` paper specular dot inside it. Paired right (`10px` gap) with **`PinAI`** in `IBM Plex Sans` `600` (`-0.03em` tracking).

## Layout, Spacing, Radius & Borders

- **Grid & Spacing**: `4px` base (`4, 8, 12, 16, 24, 32, 48, 64, 96`). Marketing frame `1120px` divided by full-bleed `1px` hairlines instead of floating box grids.
- **Radius Policy**: `0px` on panes, tables, split views, and dividers; `2px` on buttons, inputs, code blocks, and chips; `9999px` only on the pinhead dot and radio toggles. Zero `12px–24px` rounded cards.
- **Borders & Shadows**: Separation uses `1px solid var(--border)` between adjacent planes—never double-bordered cards. `box-shadow: none` on static UI; only light-mode popovers use `0 6px 20px rgba(22, 22, 20, 0.08)` (dark mode uses a `1px` border).

## Iconography

**Lucide** (`lucide-react`, ISC License) at **`1.5px` stroke** (`16px` inline, `18px` toolbars). Functional verbs only (pin, split, copy, switch, key)—never icons inside tinted circles.

## Motion Principles

- **Timing & Curves**: `90ms` hover/press; `180ms` drawers/menus; `280ms` hero swaps. Enter: `cubic-bezier(0.2, 0.0, 0.0, 1.0)`; exit: `cubic-bezier(0.4, 0.0, 1.0, 1.0)`.
- **Constraints**: Animate only `transform`, `opacity`, and hairline `scaleX`/`clip-path`. Never animate layout geometry, font weight, blurs, or ambient loops.
- **Transitions & Streaming**: Fixed shell stays anchored while views cross-fade `120ms`. Streaming tokens append directly into the `720px` column behind a `2px × 15px` vermilion block cursor that vanishes on completion; auto-scroll pauses if the user scrolls up.

## Landing Hero & Section Sequence

**Hero (`1120px` split frame, `1px` center rule):**
- **Left (`42%`)**: `label-xs` datum (`PINAI · MODEL ACCESS`), `Newsreader` `48px` headline (*"Two fast frontier models. One fixed plan."*), one factual sentence (`DeepSeek V4.1 Flash and GLM 5.3 Flash. $10/month with $20 in weekly API credits.`), vermilion primary CTA (`Start for $10/mo`), and text link (`Model specs ->`).
- **Right (`58%`)**: **Live Split Workbench Specimen**. On load, a prompt types once (`18ms/char`) and streams side-by-side replies from `deepseek-v4.1-flash` and `glm-5.3-flash`, while an `IBM Plex Mono` counter ticks latency (`ms`) and deducts `$0.0014` from a `$20.00 / wk` ruler. Visitors can switch `Compare`, `DeepSeek`, or `GLM` tabs live.

**Section Sequence:**
1. Split Hero + Live Workbench Specimen
2. **Model Ledger**: 2-row spec table (`DeepSeek V4.1 Flash`, `GLM 5.3 Flash`) covering context, throughput, token cost vs. weekly credits, and strengths.
3. **Single-Plan Pricing Sheet**: One horizontal architectural band detailing `$10/mo` billing and `$20/wk` renewing credits with concrete usage math—zero fake tiers.
4. **Custom Harnesses (Coming Soon)**: Blueprint spec strip for PinAI-built model environments with a quiet notification input.
5. **Colophon Footer**: Docs, status, terms, theme toggle.

## Chat App Layout Signature

Rejects ChatGPT/Claude speech bubbles and cluttered left folders for a **3-Zone Instrument Workbench**:
1. **Top `44px` Datum Bar**: Wordmark, mode switch (`DeepSeek V4.1 Flash` | `GLM 5.3 Flash` | `Split`), live `$18.42 / $20.00 wk` mono credit gauge, and account link.
2. **Full-Column Editorial Transcript**: Prompts and replies sit flush-left on a `720px` axis separated by `1px` hairlines—like an annotated engineering log—with right-aligned mono telemetry (`model · tokens · $cost · ms`) and one-click **Pin**.
3. **Collapsible `260px` Pin & Thread Rail**: Separates **Pinned Turns** (fixed session coordinates) from chronological threads, paired with a docked `1px`-framed composer.

## 5 Rules for Keeping the Admin Dashboard On-Brand

1. **Ledger Strips Over KPI Cards**: One `1px`-ruled 4-column mono metric bar directly above full-width tables—no rounded stat cards.
2. **Graphite Charts, One Vermilion Series**: Plot baseline volume in `text-2` graphite; reserve `accent` (`#B83212` / `#F2613D`) for active-week burn or anomaly thresholds.
3. **Square Status Dots, Zero Pastel Pills**: Show states (`active`, `throttled`, `error`) as a `6px` square dot beside `11px` uppercase mono text on `surface-1`.
4. **Docked `420px` Inspector Drawer**: Clicking a user, key, or reset log opens a `1px`-bordered right drawer—never centered modals.
5. **Token & Density Parity**: Use the exact `4px` spacing grid, `0px/2px` radii, and `1px` borders as the chat app.
