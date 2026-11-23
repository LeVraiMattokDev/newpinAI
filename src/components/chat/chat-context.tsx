"use client";

import { createContext, useContext } from "react";
import type { Catalog, ChatBridge, ChatUser, ConversationSummary, Wallet } from "./types";

export type ChatShellValue = {
  user: ChatUser;
  catalog: Catalog | null;
  wallet: Wallet | null;
  conversations: ConversationSummary[];
  listLoading: boolean;
  hasMore: boolean;
  query: string;
  setQuery: (q: string) => void;
  loadMore: () => void;
  refreshList: () => void;
  /** Refetch the list now and again after the server has had time to generate a title. */
  refreshListSoon: () => void;
  rename: (id: string, title: string) => Promise<boolean>;
  setPinned: (id: string, pinned: boolean) => Promise<void>;
  remove: (id: string) => Promise<void>;
  activeId: string | null;
  setActiveId: (id: string | null) => void;
  /** Bumped by "New conversation" so the empty chat page remounts. */
  newNonce: number;
  newConversation: () => void;
  openDrawer: () => void;
  openShortcuts: () => void;
  /** ChatView registers the actions global shortcuts call. */
  setBridge: (b: ChatBridge | null) => void;
};

export const ChatShellContext = createContext<ChatShellValue | null>(null);

export function useChatShell(): ChatShellValue {
  const v = useContext(ChatShellContext);
  if (!v) throw new Error("useChatShell must be used inside <ChatShell>");
  return v;
}
