"use client";

import { Copy, RefreshCcw } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { ChatMessage } from "@/lib/chat/types";
import { cn, formatRelativeTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface MessageBubbleProps {
  message: ChatMessage;
  onRetry?: () => void;
}

export function MessageBubble({ message, onRetry }: MessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <div className={cn("flex w-full", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-[28px] border px-5 py-4 shadow-sm",
          isUser
            ? "border-primary/20 bg-primary text-primary-foreground"
            : "border-border/70 bg-card/90 backdrop-blur"
        )}
      >
        <div className="prose prose-sm max-w-none dark:prose-invert">
          {isUser ? (
            <p className="whitespace-pre-wrap text-sm leading-6">{message.content}</p>
          ) : (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
          )}
        </div>
        <div className="mt-4 flex items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>{formatRelativeTime(message.createdAt)}</span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                await navigator.clipboard.writeText(message.content);
                toast.success("Message copied");
              }}
            >
              <Copy className="h-4 w-4" />
              Copy
            </Button>
            {!isUser && onRetry ? (
              <Button size="sm" variant="ghost" onClick={onRetry}>
                <RefreshCcw className="h-4 w-4" />
                Retry
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
