import { ChatMessage } from "@/lib/chat/types";
import { chatRepo } from "@/lib/persistence/chat-repo";

export function loadConversationContext(chatId: string) {
  const session = chatRepo.getChat(chatId);
  const messages = chatRepo.listMessages(chatId);
  return {
    session,
    messages,
    recentMessages: messages.slice(-8),
    summary: session?.summary ?? null
  };
}

export function buildConversationMessages(messages: ChatMessage[]) {
  return messages.slice(-8).map((message) => ({
    role: message.role,
    content: message.content
  }));
}

export function summarizeConversationLocally(messages: ChatMessage[]) {
  const summaryParts = messages.slice(-10).map((message) => {
    const prefix = message.role === "user" ? "User" : "Assistant";
    return `${prefix}: ${message.content.slice(0, 140)}`;
  });

  return summaryParts.join(" | ").slice(0, 600);
}
