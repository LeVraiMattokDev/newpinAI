"use client";

import { DotsThree, X } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AccountMenu } from "@/components/app/account-menu";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { CreditRule } from "@/components/ui/credit-rule";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Menu, MenuItem } from "@/components/ui/menu";
import { Kbd, Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { formatMicros } from "@/lib/money";
import { useChatShell } from "./chat-context";
import { BUCKETS, bucketOf, renewDate, rowDate } from "./format";
import type { ConversationSummary } from "./types";

const noopSubscribe = () => () => {};
export function useIsMac() {
  return useSyncExternalStore(
    noopSubscribe,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => false,
  );
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const shell = useChatShell();
  const router = useRouter();
  const mac = useIsMac();
  const [toDelete, setToDelete] = useState<ConversationSummary | null>(null);
  const { conversations, query, wallet } = shell;

  const groups = useMemo(() => {
    if (query.trim()) return [{ label: "Results", items: conversations }];
    const now = new Date();
    return BUCKETS.map((label) => ({ label, items: conversations.filter((c) => bucketOf(c.updatedAt, c.pinned, now) === label) })).filter((g) => g.items.length);
  }, [conversations, query]);

  async function confirmDelete() {
    if (!toDelete) return;
    const id = toDelete.id;
    setToDelete(null);
    await shell.remove(id);
    if (shell.activeId === id) router.push("/chat");
  }

  return (
    <div className="flex h-full w-full min-w-0 flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between px-4">
        <Link href="/chat" onClick={(e) => {
            e.preventDefault();
            shell.newConversation();
          }}
          aria-label="PinAI, new conversation" className="inline-flex rounded-[2px]">
          <Logo />
        </Link>
        {onNavigate ? (
          <button type="button" onClick={onNavigate} aria-label="Close conversations" title="Close" className="-mr-2 grid size-10 place-items-center text-fg-3 hover:text-fg">
            <X size={18} />
          </button>
        ) : null}
      </div>

      <div className="space-y-2 px-3 pb-3">
        <Button variant="secondary" className="w-full justify-between" onClick={shell.newConversation}>
          New conversation
          <Kbd className="hidden lg:inline-flex">{mac ? "⇧⌘O" : "Ctrl+Shift+O"}</Kbd>
        </Button>
        <div className="relative">
          <Input
            data-chat-search
            type="search"
            value={query}
            onChange={(e) => shell.setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && query) {
                e.preventDefault();
                shell.setQuery("");
              }
            }}
            placeholder="Search conversations"
            aria-label="Search conversations"
            autoComplete="off"
            className="appearance-none pr-12 [&::-webkit-search-cancel-button]:hidden"
          />
          <Kbd className="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 lg:inline-flex">{mac ? "⌘K" : "Ctrl+K"}</Kbd>
        </div>
      </div>

      <nav aria-label="Conversation history" className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3">
        {shell.listLoading && !conversations.length ? (
          <div className="space-y-3 px-4 pt-2" aria-hidden>
            {[70, 52, 64, 44, 58].map((w) => (
              <div key={w} style={{ width: `${w}%` }}>
                <Skeleton className="h-3.5" />
              </div>
            ))}
          </div>
        ) : null}
        {!shell.listLoading && !conversations.length ? (
          <p className="px-4 pt-2 text-[13px] text-fg-3">{query.trim() ? `No conversations match “${query.trim()}”.` : "No conversations yet. Your history appears here."}</p>
        ) : null}
        {groups.map((g) => (
          <section key={g.label} aria-label={g.label} className="mb-3">
            <h2 className="px-4 pt-2 pb-1 text-xs font-medium text-fg-3">{g.label}</h2>
            <ul>
              {g.items.map((c) => (
                <Row key={c.id} c={c} active={shell.activeId === c.id} onDelete={() => setToDelete(c)} onNavigate={onNavigate} />
              ))}
            </ul>
          </section>
        ))}
        {shell.hasMore ? (
          <div className="px-3">
            <Button variant="ghost" size="sm" className="w-full" onClick={shell.loadMore}>
              Load older conversations
            </Button>
          </div>
        ) : null}
      </nav>

      <div className="shrink-0 space-y-3 border-t border-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Link href="/account/usage" className="block rounded-[2px]" aria-label="Credit usage" title="View usage">
          {wallet ? (
            <>
              <CreditRule variant="compact" allowance={wallet.allowance} remaining={wallet.remaining} reserved={wallet.reserved} />
              <span className="mt-1 block truncate font-mono text-xs text-fg-3">
                {formatMicros(wallet.remaining)} left · renews {renewDate(wallet.periodEnd)}
              </span>
            </>
          ) : (
            <div aria-hidden className="space-y-2">
              <Skeleton className="h-3" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          )}
        </Link>
        <div className="flex items-center gap-3">
          <AccountMenu user={shell.user} side="top" align="start" />
          <span className="min-w-0 flex-1 truncate text-[13px] text-fg-2">{shell.user.name}</span>
        </div>
      </div>

      <Dialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete conversation?"
        description={toDelete ? <span className="break-words">“{toDelete.title}” and all of its messages will be permanently deleted.</span> : null}
        footer={
          <>
            <Button variant="ghost" onClick={() => setToDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmDelete}>
              Delete
            </Button>
          </>
        }
      />
    </div>
  );
}

function Row({ c, active, onDelete, onNavigate }: { c: ConversationSummary; active: boolean; onDelete: () => void; onNavigate?: () => void }) {
  const shell = useChatShell();
  const [renaming, setRenaming] = useState(false);
  const [side, setSide] = useState<"top" | "bottom">("bottom");
  const rowRef = useRef<HTMLLIElement>(null);
  const [draft, setDraft] = useState(c.title);

  const measure = () => {
    const r = rowRef.current?.getBoundingClientRect();
    if (r) setSide(r.top > window.innerHeight * 0.55 ? "top" : "bottom");
  };

  async function commit() {
    setRenaming(false);
    if (draft.trim() && draft.trim() !== c.title) await shell.rename(c.id, draft);
  }

  if (renaming) {
    return (
      <li className="px-3 py-1">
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
              e.stopPropagation();
              setDraft(c.title);
              setRenaming(false);
            }
          }}
          className="h-8 text-sm"
        />
      </li>
    );
  }

  return (
    <li ref={rowRef} onPointerEnter={measure} onFocus={measure} className="group relative has-[[aria-expanded=true]]:z-20">
      <Link
        href={`/chat/${c.id}`}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-10 items-center gap-2 border-l-2 py-1.5 pr-3 pl-[14px] text-sm lg:min-h-8",
          active ? "border-accent bg-accent-soft text-fg" : "border-transparent text-fg-2 hover:bg-surface-2 hover:text-fg",
        )}
      >
        <span className="min-w-0 flex-1 truncate">{c.title}</span>
        {c.pinned ? <span className="sr-only">Pinned</span> : null}
        <time dateTime={c.updatedAt} className="shrink-0 font-mono text-[11px] text-fg-3 group-focus-within:hidden group-hover:hidden [@media(hover:none)]:hidden">
          {rowDate(c.updatedAt)}
        </time>
      </Link>
      <div className="absolute inset-y-0 right-1 flex items-center opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 has-[[aria-expanded=true]]:opacity-100 [@media(hover:none)]:opacity-100">
        <Menu
          side={side}
          align="end"
          label={`Actions for ${c.title}`}
          className="min-w-40"
          trigger={(p) => (
            <button {...p} type="button" aria-label={`Actions for ${c.title}`} title="Actions" className="grid size-8 place-items-center text-fg-2 hover:bg-surface-2 hover:text-fg lg:size-7">
              <DotsThree size={18} weight="bold" />
            </button>
          )}
        >
          <MenuItem
            onSelect={() => {
              setDraft(c.title);
              setRenaming(true);
            }}
          >
            Rename
          </MenuItem>
          <MenuItem onSelect={() => shell.setPinned(c.id, !c.pinned)}>{c.pinned ? "Unpin" : "Pin"}</MenuItem>
          <MenuItem danger onSelect={onDelete}>
            Delete…
          </MenuItem>
        </Menu>
      </div>
    </li>
  );
}
