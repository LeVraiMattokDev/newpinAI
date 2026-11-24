"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { USAGE_CHANGED_EVENT } from "@/lib/chat-stream";
import { ChatShellContext } from "./chat-context";
import { Drawer } from "./drawer";
import { ShortcutsDialog } from "./shortcuts-dialog";
import { Sidebar } from "./sidebar";
import type { Catalog, ChatBridge, ChatUser, ConversationSummary, Wallet } from "./types";

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

const isEditable = (el: Element | null) =>
  !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || (el as HTMLElement).isContentEditable);

/**
 * Persistent chrome of the chat area: sidebar (or drawer), shared data (models, credit,
 * conversation list) and global keyboard shortcuts. Pages render inside <main>.
 */
export function ChatShell({ user, children }: { user: ChatUser; children: React.ReactNode }) {
  const router = useRouter();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [query, setQueryState] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [newNonce, setNewNonce] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const bridge = useRef<ChatBridge | null>(null);
  const queryRef = useRef("");
  const reqId = useRef(0);
  const setBridge = useCallback((b: ChatBridge | null) => {
    bridge.current = b;
  }, []);

  // ── shared data ────────────────────────────────────────────────────────
  useEffect(() => {
    let alive = true;
    getJson<Catalog>("/api/models").then((c) => alive && c && setCatalog(c));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    const load = () =>
      getJson<{ wallet: Wallet }>("/api/me/usage").then((u) => alive && u && setWallet(u.wallet));
    load();
    window.addEventListener(USAGE_CHANGED_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(USAGE_CHANGED_EVENT, load);
    };
  }, []);

  const fetchList = useCallback(async (q: string) => {
    const id = ++reqId.current;
    const data = await getJson<{ items: ConversationSummary[]; hasMore: boolean }>(`/api/conversations?q=${encodeURIComponent(q)}`);
    if (id !== reqId.current) return;
    if (data) {
      setConversations(data.items);
      setHasMore(data.hasMore);
    }
    setListLoading(false);
  }, []);

  useEffect(() => {
    queryRef.current = query;
    const t = setTimeout(() => fetchList(query), query ? 250 : 0);
    return () => clearTimeout(t);
  }, [query, fetchList]);

  const setQuery = useCallback((q: string) => {
    setQueryState(q);
    if (q) setListLoading(true);
  }, []);

  const refreshList = useCallback(() => void fetchList(queryRef.current), [fetchList]);
  const refreshListSoon = useCallback(() => {
    void fetchList(queryRef.current);
    setTimeout(() => void fetchList(queryRef.current), 2200);
  }, [fetchList]);

  const loadMore = useCallback(async () => {
    const last = conversations.at(-1);
    if (!last) return;
    const data = await getJson<{ items: ConversationSummary[]; hasMore: boolean }>(
      `/api/conversations?q=${encodeURIComponent(queryRef.current)}&before=${encodeURIComponent(last.updatedAt)}`,
    );
    if (!data) return;
    setConversations((prev) => [...prev, ...data.items.filter((i) => !prev.some((p) => p.id === i.id))]);
    setHasMore(data.hasMore);
  }, [conversations]);

  const patch = useCallback(async (id: string, body: { title?: string; pinned?: boolean }) => {
    const res = await fetch(`/api/conversations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    return !!res?.ok;
  }, []);

  const rename = useCallback(
    async (id: string, title: string) => {
      const t = title.trim();
      if (!t) return false;
      setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title: t } : c)));
      const ok = await patch(id, { title: t });
      if (!ok) refreshList();
      return ok;
    },
    [patch, refreshList],
  );

  const setPinned = useCallback(
    async (id: string, pinned: boolean) => {
      setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, pinned } : c)));
      await patch(id, { pinned });
      refreshList();
    },
    [patch, refreshList],
  );

  const remove = useCallback(
    async (id: string) => {
      setConversations((prev) => prev.filter((c) => c.id !== id));
      await fetch(`/api/conversations/${id}`, { method: "DELETE" }).catch(() => null);
      refreshList();
    },
    [refreshList],
  );

  const newConversation = useCallback(() => {
    setNewNonce((n) => n + 1);
    setDrawerOpen(false);
    router.push("/chat");
    requestAnimationFrame(() => bridge.current?.focusComposer());
  }, [router]);

  // ── global shortcuts ───────────────────────────────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      if (mod && !e.shiftKey && key === "k") {
        e.preventDefault();
        if (!window.matchMedia("(min-width: 1024px)").matches) setDrawerOpen(true);
        requestAnimationFrame(() => {
          const inputs = Array.from(document.querySelectorAll<HTMLInputElement>("[data-chat-search]"));
          inputs.find((i) => i.offsetParent !== null)?.focus();
        });
      } else if (mod && e.shiftKey && key === "o") {
        e.preventDefault();
        newConversation();
      } else if (mod && e.shiftKey && key === "c") {
        e.preventDefault();
        bridge.current?.copyLast();
      } else if ((mod && key === "/") || (e.key === "?" && !mod && !isEditable(document.activeElement))) {
        e.preventDefault();
        setShortcutsOpen(true);
      } else if (e.key === "/" && !mod && !e.altKey && !isEditable(document.activeElement)) {
        e.preventDefault();
        bridge.current?.focusComposer();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [newConversation]);

  const value = useMemo(
    () => ({
      user,
      catalog,
      wallet,
      conversations,
      listLoading,
      hasMore,
      query,
      setQuery,
      loadMore,
      refreshList,
      refreshListSoon,
      rename,
      setPinned,
      remove,
      activeId,
      setActiveId,
      newNonce,
      newConversation,
      openDrawer: () => setDrawerOpen(true),
      openShortcuts: () => setShortcutsOpen(true),
      setBridge,
    }),
    [user, catalog, wallet, conversations, listLoading, hasMore, query, setQuery, loadMore, refreshList, refreshListSoon, rename, setPinned, remove, activeId, newNonce, newConversation, setBridge],
  );

  return (
    <ChatShellContext value={value}>
      <div className="flex h-dvh overflow-hidden bg-bg text-fg">
        <a
          href="#chat-main"
          className="sr-only z-[60] rounded-[2px] bg-accent px-3 py-2 text-sm font-medium text-accent-fg focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to conversation
        </a>
        <aside aria-label="Conversations" className="hidden w-[260px] shrink-0 border-r border-line lg:flex">
          <Sidebar />
        </aside>
        <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} label="Conversations">
          <Sidebar variant="drawer" onNavigate={() => setDrawerOpen(false)} />
        </Drawer>
        <main id="chat-main" tabIndex={-1} className="flex min-w-0 flex-1 flex-col outline-none">
          {children}
        </main>
      </div>
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </ChatShellContext>
  );
}
