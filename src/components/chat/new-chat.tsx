"use client";

import { ChatView } from "./chat-view";
import { useChatShell } from "./chat-context";

/** The empty conversation. Remounts when "New conversation" is chosen, even from /chat/<id> set by replaceState. */
export function NewChat() {
  const { newNonce } = useChatShell();
  return <ChatView key={newNonce} conversationId={null} />;
}
