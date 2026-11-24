"use client";

import { DotsThree, List } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import { Menu, MenuItem } from "@/components/ui/menu";
import { Kbd, Skeleton } from "@/components/ui/misc";
import { ChatHttpError, notifyUsageChanged, streamChat, type ClientEvent } from "@/lib/chat-stream";
import { LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/cn";
import { formatMicros } from "@/lib/money";
import { useChatShell } from "./chat-context";
import { copyText } from "./clipboard";
import { Composer, COLUMN, GRID } from "./composer";
import { EmptyState } from "./empty-state";
import { Turn } from "./turn";
import { fromDTO, type MessageDTO, type Msg } from "./types";

type Action =
  | { type: "send"; conversationId?: string; content: string }
  | { type: "edit"; conversationId: string; messageId: string; content: string }
  | { type: "regenerate"; conversationId: string; messageId: string };

type Load = "loading" | "ready" | "notfound" | "error";

let tmpCounter = 0;
const tmpId = () => `tmp-${Date.now()}-${tmpCounter++}`;

const blankAssistant = (modelSlug: string | null): Msg => ({
  id: tmpId(),
  role: "assistant",
  content: "",
  reasoning: null,
  modelSlug,
  status: "streaming",
  errorCode: null,
  isDemo: false,
  inputTokens: null,
  outputTokens: null,
  cost: null,
  durationMs: null,
  pending: true,
});

async function fetchConversation(id: string) {
  try {
    const res = await fetch(`/api/conversations/${id}`, { cache: "no-store" });
    if (res.status === 404 || res.status === 422 || res.status === 403) return "notfound" as const;
    if (!res.ok) return "error" as const;
    return (await res.json()) as { conversation: { id: string; title: string; modelSlug: string; pinned: boolean }; messages: MessageDTO[] };
  } catch {
    return "error" as const;
  }
}

/** Break at the last whitespace so text appends in whole words. */
function cutAtWord(s: string) {
  const i = Math.max(s.lastIndexOf(" "), s.lastIndexOf("\n"), s.lastIndexOf("\t"));
  return i < 0 ? 0 : i + 1;
}

export type InitialConversation = { conversation: { id: string; title: string; modelSlug: string; pinned: boolean }; messages: MessageDTO[] } | "notfound";

export function ChatView({ conversationId, initial }: { conversationId: string | null; initial?: InitialConversation }) {
  const shell = useChatShell();
  const { catalog, user } = shell;
  const reduce = useReducedMotion();

  const loaded = initial && initial !== "notfound" ? initial : null;
  const [load, setLoad] = useState<Load>(initial === "notfound" ? "notfound" : "ready");
  const [messages, setMessages] = useState<Msg[]>(() => loaded?.messages.map(fromDTO) ?? []);
  const [convTitle, setConvTitle] = useState<string | null>(loaded?.conversation.title ?? null);
  const [convModel, setConvModel] = useState<string | null>(loaded?.conversation.modelSlug ?? null);
  const [convPinned, setConvPinned] = useState(loaded?.conversation.pinned ?? false);
  const [modelChoice, setModelChoice] = useState<string | null>(null);
  const [thinkChoice, setThinkChoice] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [atBottom, setAtBottom] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [convId, setConvId] = useState<string | null>(conversationId);

  const msgsRef = useRef<Msg[]>(loaded?.messages.map(fromDTO) ?? []);
  const convIdRef = useRef<string | null>(conversationId);
  const alive = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const assistantRef = useRef<string | null>(null);
  const stopRequested = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  // Opening an existing conversation lands on the start of its last turn; following the bottom only begins once a reply streams.
  const startAnchored = (loaded?.messages.length ?? 0) > 0 && !loaded?.messages.some((m) => m.status === "streaming");
  const anchorLast = useRef(startAnchored);
  const following = useRef(!startAnchored);
  const lastTop = useRef(0);

  const setMsgs = useCallback((fn: (prev: Msg[]) => Msg[]) => {
    msgsRef.current = fn(msgsRef.current);
    setMessages(msgsRef.current);
  }, []);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // ── models / preferences ───────────────────────────────────────────────
  const models = useMemo(() => catalog?.models ?? [], [catalog]);
  const modelSlug = useMemo(() => {
    const ok = (s: string | null | undefined) => (s && models.some((m) => m.slug === s) ? s : null);
    return ok(modelChoice) ?? ok(convModel) ?? ok(user.preferences.defaultModel) ?? models[0]?.slug ?? null;
  }, [models, modelChoice, convModel, user.preferences.defaultModel]);
  const model = models.find((m) => m.slug === modelSlug) ?? null;
  const thinkWanted = thinkChoice ?? user.preferences.reasoningDefault ?? false;
  const think = !!model?.supportsReasoning && thinkWanted;
  const blocked = !!catalog && catalog.access !== "ok";

  // ── reload (only after a failed load; the page normally supplies the conversation) ──
  useEffect(() => {
    if (!conversationId || reloadKey === 0) return;
    let cancelled = false;
    fetchConversation(conversationId).then((r) => {
      if (cancelled) return;
      if (r === "notfound" || r === "error") return setLoad(r);
      msgsRef.current = r.messages.map(fromDTO);
      setMessages(msgsRef.current);
      setConvTitle(r.conversation.title);
      setConvModel(r.conversation.modelSlug);
      setConvPinned(r.conversation.pinned);
      anchorLast.current = r.messages.length > 0 && !r.messages.some((m) => m.status === "streaming");
      following.current = !anchorLast.current;
      setLoad("ready");
    });
    return () => {
      cancelled = true;
    };
  }, [conversationId, reloadKey]);

  // Active conversation for the sidebar highlight.
  useEffect(() => {
    shell.setActiveId(conversationId);
    return () => shell.setActiveId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  const serverStreaming = !busy && messages.some((m) => m.status === "streaming");
  // A reply still being written elsewhere (another tab, or before we navigated back): poll until it settles.
  useEffect(() => {
    if (!serverStreaming || !convIdRef.current) return;
    const id = convIdRef.current;
    const t = setInterval(async () => {
      const r = await fetchConversation(id);
      if (typeof r === "string" || !alive.current) return;
      msgsRef.current = r.messages.map(fromDTO);
      setMessages(msgsRef.current);
      if (!r.messages.some((m) => m.status === "streaming")) {
        notifyUsageChanged();
        shell.refreshListSoon();
      }
    }, 1500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverStreaming]);

  // ── scrolling ─────────────────────────────────────────────────────────
  const scrollToBottom = useCallback((smooth = false) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth && !reduce ? "smooth" : "auto" });
  }, [reduce]);

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const ro = new ResizeObserver(() => {
      if (anchorLast.current) {
        const el = scrollerRef.current;
        const arts = content.querySelectorAll("article");
        const art = arts[arts.length - 1];
        if (el && art) {
          el.scrollTop = art.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 8;
          lastTop.current = el.scrollTop;
        }
      } else if (following.current) {
        const el = scrollerRef.current;
        if (el) {
          el.scrollTop = el.scrollHeight;
          lastTop.current = el.scrollTop;
        }
      }
    });
    ro.observe(content);
    return () => ro.disconnect();
  }, [load]);

  const releaseAnchor = () => {
    anchorLast.current = false;
  };

  const onScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (dist < 48) {
      following.current = true;
      setAtBottom(true);
    } else {
      if (el.scrollTop < lastTop.current - 1) following.current = false;
      setAtBottom(false);
    }
    lastTop.current = el.scrollTop;
  };

  // ── generation ────────────────────────────────────────────────────────
  const patchAssistant = useCallback(
    (patch: Partial<Msg> | ((m: Msg) => Partial<Msg>)) => {
      const id = assistantRef.current;
      setMsgs((prev) => prev.map((m) => (m.id === id ? { ...m, ...(typeof patch === "function" ? patch(m) : patch) } : m)));
    },
    [setMsgs],
  );

  const reloadFromServer = useCallback(async () => {
    const id = convIdRef.current;
    if (!id) return;
    const r = await fetchConversation(id);
    if (typeof r === "string" || !alive.current) return;
    msgsRef.current = r.messages.map(fromDTO);
    setMessages(msgsRef.current);
  }, []);

  const run = useCallback(
    async (action: Action, tempAssistantId: string) => {
      const slug = modelSlug;
      if (!slug) return;
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      assistantRef.current = tempAssistantId;
      stopRequested.current = false;
      setBusy(true);
      setStopping(false);
      setAnnounce("");
      anchorLast.current = false;
      following.current = true;

      const pend = { text: "", reasoning: "" };
      let raf = 0;
      let idle: ReturnType<typeof setTimeout> | undefined;
      let reasoningStart = 0;
      let thinkingMs: number | null = null;
      const flush = (final: boolean) => {
        raf = 0;
        const t = final ? pend.text.length : cutAtWord(pend.text);
        const r = final ? pend.reasoning.length : cutAtWord(pend.reasoning);
        if (!t && !r) return;
        const addT = pend.text.slice(0, t);
        const addR = pend.reasoning.slice(0, r);
        pend.text = pend.text.slice(t);
        pend.reasoning = pend.reasoning.slice(r);
        patchAssistant((m) => ({ content: m.content + addT, reasoning: addR || m.reasoning ? (m.reasoning ?? "") + addR : null }));
      };
      const schedule = () => {
        if (!raf) raf = requestAnimationFrame(() => flush(false));
        clearTimeout(idle);
        idle = setTimeout(() => flush(true), 300); // never hold a trailing word for long
      };

      const handle = (ev: ClientEvent) => {
        switch (ev.type) {
          case "meta": {
            const oldId = assistantRef.current;
            assistantRef.current = ev.assistantMessageId;
            setMsgs((prev) => {
              const i = prev.findIndex((m) => m.id === oldId);
              return prev.map((m, idx) => {
                if (idx === i) return { ...m, id: ev.assistantMessageId, pending: false, modelSlug: ev.modelSlug, isDemo: ev.isDemo };
                if (idx === i - 1 && m.role === "user") return { ...m, id: ev.userMessageId, pending: false };
                return m;
              });
            });
            setConvTitle(ev.conversationTitle);
            if (!convIdRef.current) {
              convIdRef.current = ev.conversationId;
              setConvId(ev.conversationId);
              if (alive.current) {
                // Keep the live stream mounted: only the address bar changes.
                window.history.replaceState(null, "", `/chat/${ev.conversationId}`);
                shell.setActiveId(ev.conversationId);
              }
            }
            shell.refreshList();
            break;
          }
          case "reasoning":
            if (stopRequested.current) break;
            if (!reasoningStart) reasoningStart = performance.now();
            pend.reasoning += ev.text;
            schedule();
            break;
          case "text":
            if (stopRequested.current) break;
            if (reasoningStart && thinkingMs == null) {
              thinkingMs = performance.now() - reasoningStart;
              flush(true);
              patchAssistant({ thinkingMs });
            }
            pend.text += ev.text;
            schedule();
            break;
          case "done":
            flush(true);
            if (reasoningStart && thinkingMs == null) thinkingMs = performance.now() - reasoningStart;
            patchAssistant({
              status: ev.status,
              inputTokens: ev.inputTokens,
              outputTokens: ev.outputTokens,
              cost: ev.cost,
              costEstimated: ev.costEstimated,
              durationMs: ev.durationMs,
              thinkingMs,
              errorCode: ev.errorCode ?? null,
              errorMessage: ev.errorMessage ?? null,
            });
            setAnnounce(ev.status === "complete" ? "Response complete" : ev.status === "stopped" ? "Response stopped" : "Response failed");
            break;
        }
      };

      let finished = false;
      try {
        for await (const ev of streamChat({ action, modelSlug: slug, reasoning: think }, ctrl.signal)) {
          handle(ev);
          if (ev.type === "done") finished = true;
        }
      } catch (e) {
        flush(true);
        if (ctrl.signal.aborted) {
          // stopped by the user: reconciled below
        } else if (e instanceof ChatHttpError) {
          patchAssistant({ status: "error", errorCode: e.error.code, errorMessage: e.error.message, errorDetails: e.error.details ?? null });
          setAnnounce("Response failed");
          // The server keeps the prompt when it refuses after saving it; learn its id so Retry doesn't duplicate it.
          const id = convIdRef.current;
          if (id && alive.current) {
            fetchConversation(id).then((r) => {
              if (typeof r === "string") return;
              const last = r.messages.at(-1);
              if (last?.role === "user") setMsgs((prev) => prev.map((m, i) => (i === prev.length - 2 && m.role === "user" && m.pending ? { ...m, id: last.id, pending: false } : m)));
            });
          }
        } else {
          patchAssistant({ status: "error", errorCode: "network", errorMessage: "The connection was interrupted before the reply finished." });
          setAnnounce("Response failed");
        }
      } finally {
        flush(true);
        clearTimeout(idle);
        if (raf) cancelAnimationFrame(raf);
        // A stream that ended without "done" (dropped connection) must not stay in the streaming state.
        if (!finished) patchAssistant((m) => (m.status === "streaming" ? { status: stopRequested.current ? "stopped" : "error", errorCode: stopRequested.current ? null : "network" } : {}));
        abortRef.current = null;
        if (alive.current) {
          setBusy(false);
          setStopping(false);
        }
        notifyUsageChanged();
        shell.refreshListSoon();
        if (stopRequested.current && !finished) setTimeout(() => alive.current && void reloadFromServer(), 900);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [modelSlug, think, patchAssistant, setMsgs, reloadFromServer],
  );

  const send = useCallback(
    (text: string) => {
      if (busy || !modelSlug) return;
      const a = blankAssistant(modelSlug);
      const u: Msg = { ...blankAssistant(null), id: tmpId(), role: "user", content: text, status: "complete" };
      setMsgs((prev) => [...prev, u, a]);
      void run({ type: "send", conversationId: convIdRef.current ?? undefined, content: text }, a.id);
    },
    [busy, modelSlug, run, setMsgs],
  );

  const edit = useCallback(
    (userId: string, content: string) => {
      const cid = convIdRef.current;
      if (busy || !cid || !modelSlug) return;
      const a = blankAssistant(modelSlug);
      setMsgs((prev) => {
        const i = prev.findIndex((m) => m.id === userId);
        return i < 0 ? prev : [...prev.slice(0, i), { ...prev[i]!, content }, a];
      });
      inputRef.current?.focus();
      void run({ type: "edit", conversationId: cid, messageId: userId, content }, a.id);
    },
    [busy, modelSlug, run, setMsgs],
  );

  const regenerate = useCallback(() => {
    const cid = convIdRef.current;
    const last = msgsRef.current.at(-1);
    if (busy || !cid || !modelSlug || !last || last.role !== "assistant" || last.pending) return;
    const a = blankAssistant(modelSlug);
    setMsgs((prev) => [...prev.slice(0, -1), a]);
    inputRef.current?.focus();
    void run({ type: "regenerate", conversationId: cid, messageId: last.id }, a.id);
  }, [busy, modelSlug, run, setMsgs]);

  const retry = useCallback(() => {
    if (busy || !modelSlug) return;
    const cid = convIdRef.current;
    const list = msgsRef.current;
    const ui = list.findLastIndex((m) => m.role === "user");
    if (ui < 0) return;
    const u = list[ui]!;
    const asst = list[ui + 1];
    if (cid && asst && !asst.pending) return regenerate();
    if (cid && !u.pending) return edit(u.id, u.content);
    // Nothing of this turn exists on the server: send it again.
    setMsgs((prev) => prev.slice(0, ui));
    send(u.content);
  }, [busy, modelSlug, regenerate, edit, send, setMsgs]);

  const stop = useCallback(() => {
    const ctrl = abortRef.current;
    if (!ctrl || stopRequested.current) return;
    stopRequested.current = true;
    setStopping(true);
    patchAssistant({ status: "stopped" });
    const id = assistantRef.current;
    const real = id && !id.startsWith("tmp-");
    if (real) {
      fetch("/api/chat/stop", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ assistantMessageId: id }) }).catch(() => null);
      // Give the server a moment to send the final usage figures, then close the connection.
      setTimeout(() => ctrl.abort(), 700);
    } else ctrl.abort();
    inputRef.current?.focus();
  }, [patchAssistant]);

  // ── shortcuts bridge ──────────────────────────────────────────────────
  useEffect(() => {
    shell.setBridge({
      focusComposer: () => inputRef.current?.focus(),
      copyLast: () => {
        const last = msgsRef.current.findLast((m) => m.role === "assistant" && m.content);
        if (last) void copyText(last.content).then((ok) => ok && setAnnounce("Copied last answer"));
      },
    });
    return () => shell.setBridge(null);
  }, [shell.setBridge]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const title = shell.conversations.find((c) => c.id === convId)?.title ?? convTitle;
    document.title = `${title && title !== "New conversation" ? title : "Chat"} · PinAI`;
  }, [shell.conversations, convTitle, convId]);

  function pickExample(text: string) {
    const el = inputRef.current;
    if (!el) return;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(el, text);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.focus();
  }

  // ── derived ───────────────────────────────────────────────────────────
  const turns = useMemo(() => {
    const out: { user: Msg; assistant: Msg | null }[] = [];
    for (let i = 0; i < messages.length; i++) {
      const m = messages[i]!;
      if (m.role !== "user") continue;
      const next = messages[i + 1];
      out.push({ user: m, assistant: next?.role === "assistant" ? next : null });
    }
    return out;
  }, [messages]);

  const listed = shell.conversations.find((c) => c.id === convId);
  const displayedTitle = listed?.title ?? convTitle;
  const displayedPinned = listed?.pinned ?? convPinned;
  const nameOf = (slug: string | null) => models.find((m) => m.slug === slug)?.displayName ?? slug ?? model?.displayName ?? "–";

  return (
    <motion.div
      className="flex min-h-0 flex-1 flex-col"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduce ? 0 : 0.12 }}
    >
      <TopBar
        convId={convId}
        title={load === "ready" ? (displayedTitle && displayedTitle !== "New conversation" ? displayedTitle : "") : load === "loading" ? "" : "Conversation"}
        pinned={displayedPinned}
        actions={load === "ready" && !!convId}
      />

      <div className="relative min-h-0 flex-1">
        <div ref={scrollerRef} onScroll={onScroll} onWheel={releaseAnchor} onTouchMove={releaseAnchor} onKeyDown={releaseAnchor} className="h-full overflow-y-auto overscroll-contain" tabIndex={-1} aria-label="Conversation transcript" role="region">
          <div ref={contentRef} className={cn(COLUMN, "pt-2 pb-6", load === "ready" && turns.length === 0 && "flex min-h-full flex-col")}>
            {load === "loading" ? <TranscriptSkeleton /> : null}
            {load === "notfound" ? <NotFound /> : null}
            {load === "error" ? (
              <div className="pt-12">
                <p className="text-base font-semibold">This conversation couldn&apos;t be loaded.</p>
                <p className="mt-1 text-sm text-fg-2">Check your connection and try again.</p>
                <Button className="mt-4" onClick={() => {
                    setLoad("loading");
                    setReloadKey((k) => k + 1);
                  }}>
                  Try again
                </Button>
              </div>
            ) : null}
            {load === "ready" && turns.length === 0 ? (
              <div className={cn(GRID, "flex min-h-full flex-1 flex-col")}>
                <EmptyState catalog={catalog} model={model} onPick={pickExample} disabled={blocked || !catalog} />
              </div>
            ) : null}
            {load === "ready" && turns.length > 0 ? (
              <div>
                {turns.map((t, i) => (
                  <Turn
                    key={t.user.id}
                    n={i + 1}
                    user={t.user}
                    assistant={t.assistant}
                    modelName={nameOf(t.assistant?.modelSlug ?? modelSlug)}
                    isLast={i === turns.length - 1}
                    busy={busy}
                    canRetry={!blocked}
                    onEdit={edit}
                    onRegenerate={regenerate}
                    onRetry={retry}
                  />
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {load === "ready" || load === "loading" ? (
        <Composer
          catalog={catalog}
          modelSlug={modelSlug}
          onModelChange={setModelChoice}
          think={think}
          onThinkChange={setThinkChoice}
          streaming={busy}
          stopping={stopping}
          onSend={send}
          onStop={stop}
          sendOnEnter={user.preferences.sendOnEnter ?? true}
          inputRef={inputRef}
          onJump={
            !atBottom && turns.length > 0
              ? () => {
                  anchorLast.current = false;
                  following.current = true;
                  scrollToBottom(true);
                }
              : undefined
          }
        />
      ) : null}

      <div role="status" aria-live="polite" className="sr-only">
        {announce}
      </div>
    </motion.div>
  );
}

function TopBar({ convId, title, pinned, actions }: { convId: string | null; title: string; pinned: boolean; actions: boolean }) {
  const shell = useChatShell();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function commit() {
    setEditing(false);
    if (convId && draft.trim() && draft.trim() !== title) await shell.rename(convId, draft);
  }
  function startRename() {
    setDraft(title);
    setEditing(true);
  }
  async function doDelete() {
    setConfirmDelete(false);
    if (!convId) return;
    await shell.remove(convId);
    shell.newConversation();
  }

  const showActions = actions && !!title && !editing;
  const actionCls = "inline-flex h-8 items-center px-2 text-[13px] text-fg-2 hover:bg-surface-2 hover:text-fg";

  return (
    <header className="flex h-12 shrink-0 items-center gap-1 border-b border-line px-2 pt-[env(safe-area-inset-top)] sm:px-4 lg:px-8">
      <button type="button" onClick={shell.openDrawer} aria-label="Open conversations" title="Conversations" className="grid size-10 shrink-0 place-items-center text-fg-2 hover:text-fg lg:hidden">
        <List size={20} />
      </button>
      <LogoMark className="mr-1 shrink-0 lg:hidden" />
      <div className="min-w-0 flex-1">
        {editing ? (
          <Input
            autoFocus
            value={draft}
            maxLength={120}
            aria-label="Conversation title"
            onChange={(e) => setDraft(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void commit();
              } else if (e.key === "Escape") {
                e.preventDefault();
                setEditing(false);
              }
            }}
            className="h-8 max-w-md text-sm font-medium"
          />
        ) : (
          <h1 className={cn("truncate px-1 text-sm font-medium text-fg", !title && "sr-only")}>{title || "New conversation"}</h1>
        )}
      </div>
      {shell.catalog ? (
        <Link
          href={shell.catalog.access === "no_subscription" ? "/pricing" : "/account/usage"}
          aria-label={shell.catalog.access === "no_subscription" ? "No plan, see pricing" : "Credit left, view usage"}
          className="inline-flex h-10 shrink-0 items-center px-1.5 font-mono text-xs text-fg-2 hover:text-fg lg:hidden"
        >
          {shell.catalog.access === "no_subscription" ? "No plan" : shell.wallet ? `${formatMicros(shell.wallet.remaining)} left` : null}
        </Link>
      ) : null}
      {showActions ? (
        <>
          <div className="hidden shrink-0 items-center gap-0.5 md:flex">
            <button type="button" onClick={startRename} className={actionCls}>
              Rename
            </button>
            <button type="button" onClick={() => convId && shell.setPinned(convId, !pinned)} aria-pressed={pinned} className={actionCls}>
              {pinned ? "Unpin" : "Pin"}
            </button>
            <button type="button" onClick={() => setConfirmDelete(true)} className={cn(actionCls, "hover:text-danger")}>
              Delete
            </button>
          </div>
          <div className="md:hidden">
            <Menu
              align="end"
              label="Conversation actions"
              className="min-w-40"
              trigger={(p) => (
                <button {...p} type="button" aria-label="Conversation actions" title="Conversation actions" className="grid size-10 place-items-center text-fg-2 hover:text-fg">
                  <DotsThree size={20} weight="bold" />
                </button>
              )}
            >
              <MenuItem onSelect={startRename}>Rename</MenuItem>
              <MenuItem onSelect={() => convId && shell.setPinned(convId, !pinned)}>{pinned ? "Unpin" : "Pin"}</MenuItem>
              <MenuItem danger onSelect={() => setConfirmDelete(true)}>
                Delete…
              </MenuItem>
            </Menu>
          </div>
        </>
      ) : null}
      <button
        type="button"
        onClick={shell.openShortcuts}
        aria-label="Keyboard shortcuts"
        title="Keyboard shortcuts"
        className="ml-1 hidden h-8 shrink-0 items-center px-1 lg:inline-flex"
      >
        <Kbd className="text-fg-2 hover:text-fg">?</Kbd>
      </button>
      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete conversation?"
        description={<span className="break-words">“{title}” and all of its messages will be permanently deleted.</span>}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={doDelete}>
              Delete
            </Button>
          </>
        }
      />
    </header>
  );
}

function TranscriptSkeleton() {
  return (
    <div className="space-y-8 pt-6" aria-hidden>
      {[0, 1].map((i) => (
        <div key={i} className="border-t border-line pt-5">
          <Skeleton className="h-4 w-2/5" />
          <div className="mt-5 space-y-2.5">
            <Skeleton className="h-3.5 w-full max-w-[60ch]" />
            <Skeleton className="h-3.5 w-11/12 max-w-[60ch]" />
            <Skeleton className="h-3.5 w-3/4 max-w-[60ch]" />
          </div>
        </div>
      ))}
    </div>
  );
}

function NotFound() {
  return (
    <section className="pt-12" aria-labelledby="nf">
      <h2 id="nf" className="text-xl font-semibold tracking-[-0.01em]">
        This conversation isn&apos;t here.
      </h2>
      <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-fg-2">It may have been deleted, or it belongs to another account. Your other conversations are in the list.</p>
      <Link href="/chat" className={buttonClasses("primary", "md", "mt-5")}>
        Start a new conversation
      </Link>
    </section>
  );
}
