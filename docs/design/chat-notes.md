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
- **Honesty about demo.** Every demo reply carries a warn-coloured "Demo reply" label in the margin or inline meta
  line; the empty state states demo mode.
- **Margin column** (>= 1280px) is sticky beside long answers; below that the same figures form one mono line.
  Figures show "–" until `done`; cost gets "est." when `costEstimated` (not persisted by the API, so only live).
- **Model switch** lives in the composer (as in the direction doc); the top bar shows the active model name.
  On phones the " Flash" suffix is visually dropped (still in the accessible name).
- **Touch:** Enter always inserts a newline; message actions are always visible; targets are >= 40px.
- **Sidebar row menu** opens upward in the lower half of the viewport because the shared `Menu` popover is
  absolutely positioned and the list scrolls.
- Motion: route content fades 120 ms (opacity only), drawer slides 240 ms, all disabled under reduced motion.
