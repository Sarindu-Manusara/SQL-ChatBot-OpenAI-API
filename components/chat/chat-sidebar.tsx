"use client";

import Link from "next/link";
import { MessageSquarePlus, PencilLine, Settings2, Trash2 } from "lucide-react";
import { ChatSession } from "@/lib/chat/types";
import { cn, formatRelativeTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

interface ChatSidebarProps {
  sessions: ChatSession[];
  activeChatId: string | null;
  onCreateChat: () => Promise<void>;
  onSelectChat: (chatId: string) => Promise<void>;
  onRenameChat: (chatId: string, title: string) => Promise<void>;
  onDeleteChat: (chatId: string) => Promise<void>;
}

export function ChatSidebar({
  sessions,
  activeChatId,
  onCreateChat,
  onSelectChat,
  onRenameChat,
  onDeleteChat
}: ChatSidebarProps) {
  return (
    <aside className="rounded-[32px] border border-border/70 bg-card/85 p-4 shadow-[0_16px_60px_rgba(15,23,42,0.08)] backdrop-blur">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-primary">SQLChat AI</p>
          <h1 className="mt-2 text-xl font-semibold">Internal Data Assistant</h1>
        </div>
        <ThemeToggle />
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        <Button className="flex-1" onClick={() => void onCreateChat()}>
          <MessageSquarePlus className="h-4 w-4" />
          New chat
        </Button>
        <Button asChild variant="outline">
          <Link href="/admin">
            <Settings2 className="h-4 w-4" />
            Admin
          </Link>
        </Button>
      </div>

      <div className="space-y-2">
        {sessions.map((session) => (
          <div
            key={session.id}
            role="button"
            tabIndex={0}
            className={cn(
              "w-full rounded-2xl border p-4 text-left transition-all",
              session.id === activeChatId
                ? "border-primary/35 bg-primary/8 shadow-sm"
                : "border-border/60 bg-secondary/35 hover:bg-secondary/60"
            )}
            onClick={() => void onSelectChat(session.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                void onSelectChat(session.id);
              }
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{session.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Updated {formatRelativeTime(session.updatedAt)}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  onClick={(event) => {
                    event.stopPropagation();
                    const nextTitle = window.prompt("Rename chat", session.title);
                    if (nextTitle) {
                      void onRenameChat(session.id, nextTitle);
                    }
                  }}
                >
                  <PencilLine className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-rose-500 hover:text-rose-500"
                  onClick={(event) => {
                    event.stopPropagation();
                    if (window.confirm("Delete this chat?")) {
                      void onDeleteChat(session.id);
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}
