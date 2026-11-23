import { ChatView, type InitialConversation } from "@/components/chat/chat-view";
import { requireUserPage } from "@/server/auth/guards";
import { getConversation } from "@/server/chat/queries";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUserPage(`/chat/${id}`);
  let initial: InitialConversation = "notfound";
  if (UUID.test(id)) {
    try {
      const data = await getConversation(user.id, id);
      initial = { conversation: data.conversation, messages: data.messages };
    } catch {
      // not found or not owned: the view shows a friendly not-found state
    }
  }
  return <ChatView key={id} conversationId={id} initial={initial} />;
}
