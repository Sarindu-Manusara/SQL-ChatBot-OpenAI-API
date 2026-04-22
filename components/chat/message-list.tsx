"use client";

import { ChatMessage } from "@/lib/chat/types";
import { MessageBubble } from "@/components/chat/message-bubble";

interface MessageListProps {
  messages: ChatMessage[];
  onRetry: () => void;
}

export function MessageList({ messages, onRetry }: MessageListProps) {
  return (
    <div className="space-y-4">
      {messages.map((message) => (
        <div key={message.id} className="transition-opacity duration-200">
          <MessageBubble
            message={message}
            onRetry={message.role === "assistant" ? onRetry : undefined}
          />
        </div>
      ))}
    </div>
  );
}
