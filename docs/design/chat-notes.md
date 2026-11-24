# Chat: interaction notes

Implements the "ledger" from `direction-a.md`. Code: `src/app/(app)/chat/**`, `src/components/chat/**`.

## Structure
- `layout.tsx` (server) guards the session and mounts `ChatShell` (client): sidebar, drawer, shared data
  (models, wallet, conversation list), global shortcuts. Pages render inside `<main>`.
- `[id]/page.tsx` loads the conversation on the server (`getConversation`), so there is no skeleton flash and
  a missing or foreign id renders the not-found state without a failing request. `page.tsx` is the empty chat.
- `ChatView` owns the transcript state and the generation loop. Message state lives in a ref and is mirrored
  to React state, so event handlers never read stale data.

## Decisions
- **New conversation keeps its stream.** The first `meta` event swaps the address bar with
  `history.replaceState('/chat/<id>')`; nothing remounts. "New conversation" bumps a nonce that is the React key of
  the empty page, so it resets even though the URL was rewritten.
- **Words, not tokens.** Text is buffered and flushed on `requestAnimationFrame`, cut at the last whitespace;
  a trailing partial word is released after 300 ms of silence and at `done`.
- **Stream-safe markdown.** Content is split into top-level blocks (blank lines outside fences, `$$` math and lists);
  each block is `memo`ised, so only the tail re-renders. The accent square is a rehype plugin that appends
  itself inside the last text element (and after a table or code block).
- **Shiki is lazy** (dynamic import, one grammar at a time, dual light/dark themes through CSS variables) and
  debounced 220 ms, so streaming code is plain mono until it settles.
- **Stop** marks the turn stopped immediately, POSTs `/api/chat/stop`, keeps reading ~700 ms so the server's final
  `done` (tokens, cost) arrives, then aborts the fetch; the conversation is re-read afterwards to settle figures.
  Esc does this when the composer is focused.
- **Retry** picks the least destructive action: regenerate if the reply exists on the server, edit-with-same-text if
  only the prompt was saved (the server keeps it when it refuses after saving), otherwise send again.
- **Auto-scroll** follows via a ResizeObserver until the user scrolls up (scrollTop decreases); "Jump to latest"
  re-engages. Streaming uses instant scrolling, the button uses smooth (instant under reduced motion).
- **Errors are inline in the turn**, mapped from the code (`errors.ts`): plan needed (pricing link), credits used
  (renewal date from `details.renewsAt`), capacity/provider (retry later), rate limit (wait).
- **Honesty about demo.** The empty state states demo mode with one sentence (`DEMO_NOTICE`: canned replies, deducted at
  the real price). Each demo reply carries just "Demo" (warn-coloured word, sans) in the margin or inline meta line.
- **Margin column** (>= 1280px) is sticky beside long answers; below that the same figures form one line. Labels and
  sentences are sans 12px `fg-3`; mono is for values only (model id, tokens, cost, time). Figures show "–" until `done`;
  cost gets "est." when `costEstimated`. A failed turn shows "Not charged" only. The empty state uses the same margin
  `dl` for model facts (model, prices, context, credit left); example prompts sit at the bottom of the column above the composer.
- **Top bar** carries the title (empty on a new chat) and conversation actions Rename / Pin / Delete (a menu below md) and a `?` key
  cap for shortcuts. The model is chosen in the composer only.
- **Composer.** Focus border is `fg`, never accent; accent is only Send and the pin. "Reasoning" is a text toggle
  (`aria-pressed`, stored as `reasoningDefault`) with a tooltip. Below sm it is one row: model button (menu with both
  models and prices), Reasoning, icon Send (40x40). The estimate is hidden on phones and below $0.001. "Jump to latest" is a
  chip on the composer's top edge.
- **Message actions** are 12px text buttons (Edit after the prompt; Copy, Regenerate; Retry on a stopped turn with no
  text). Coarse pointers get a 40px hit area through a pseudo-element.
- **Sidebar** (260px rail, logo at 16px inset, account block at the bottom): New conversation is secondary with separate
  key caps; search is a borderless field with a bottom hairline; rows truncate, show the time only on hover/focus/active,
  active = 2px accent rule + `surface-2`; the row action button is always visible in the drawer. A user with no plan sees
  "No plan · See pricing" instead of the credit rule.
- **Wide content on phones:** tables and code bleed to the screen edge below sm; cells use tighter padding; code blocks
  have a Wrap toggle.
- Motion: route content fades 120 ms (opacity only), drawer slides 240 ms, all disabled under reduced motion.
