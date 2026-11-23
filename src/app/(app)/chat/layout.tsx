import type { Metadata } from "next";
import { ChatShell } from "@/components/chat/chat-shell";
import { requireUserPage } from "@/server/auth/guards";

export const metadata: Metadata = { title: "Chat" };

export default async function ChatLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUserPage("/chat");
  return (
    <ChatShell user={{ name: user.name, email: user.email, role: user.role, preferences: user.preferences }}>
      {children}
    </ChatShell>
  );
}
