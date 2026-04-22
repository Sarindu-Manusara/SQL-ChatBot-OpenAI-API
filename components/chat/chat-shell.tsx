"use client";

import { useEffect } from "react";
import { Sparkles, WandSparkles } from "lucide-react";
import { useChatStore, getOrderedTemplates } from "@/lib/chat/store";
import { Card } from "@/components/ui/card";
import { ChatSidebar } from "@/components/chat/chat-sidebar";
import { ChatInput } from "@/components/chat/chat-input";
import { DebugPanel } from "@/components/chat/debug-panel";
import { MessageList } from "@/components/chat/message-list";
import { StarterPrompts } from "@/components/chat/starter-prompts";

export function ChatShell() {
  const {
    sessions,
    messagesByChat,
    activeChatId,
    loading,
    streaming,
    pinnedTemplateIds,
    lastTrace,
    bootstrap,
    createChat,
    selectChat,
    renameChat,
    deleteChat,
    sendMessage,
    retryLastUserMessage,
    togglePinnedTemplate
  } = useChatStore();

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const activeMessages = activeChatId ? messagesByChat[activeChatId] ?? [] : [];
  const orderedTemplates = getOrderedTemplates(pinnedTemplateIds);

  return (
    <main className="min-h-screen p-4 md:p-6">
      <div className="mx-auto grid max-w-[1700px] gap-4 lg:grid-cols-[300px_minmax(0,1fr)_380px]">
        <ChatSidebar
          sessions={sessions}
          activeChatId={activeChatId}
          onCreateChat={async () => {
            await createChat();
          }}
          onSelectChat={selectChat}
          onRenameChat={renameChat}
          onDeleteChat={deleteChat}
        />

        <section className="space-y-4">
          <Card className="overflow-hidden border-border/60 bg-card/65">
            <div className="border-b border-border/70 bg-hero-grid bg-[size:40px_40px] p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-card/85 px-3 py-1 text-xs font-medium text-primary shadow-sm">
                    <Sparkles className="h-3.5 w-3.5" />
                    Streaming answers with safe server-side SQL tooling
                  </div>
                  <h2 className="text-3xl font-semibold tracking-tight">Ask your operational data anything</h2>
                  <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
                    SQLChat AI routes each request through safe read-only tooling, optional semantic
                    retrieval, and the OpenAI Responses API so the model never touches SQL Server directly.
                  </p>
                </div>
                <div className="rounded-[28px] border border-primary/15 bg-card/85 px-4 py-3 shadow-sm">
                  <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Current mode</p>
                  <p className="mt-2 flex items-center gap-2 text-sm font-medium">
                    <WandSparkles className="h-4 w-4 text-primary" />
                    Natural language analytics
                  </p>
                </div>
              </div>
            </div>
            <div className="space-y-5 p-6">
              <StarterPrompts
                templates={orderedTemplates}
                pinnedTemplateIds={pinnedTemplateIds}
                onRun={sendMessage}
                onTogglePinned={togglePinnedTemplate}
              />

              <div className="min-h-[420px] rounded-[30px] border border-border/70 bg-background/65 p-4 md:p-6">
                {loading ? (
                  <div className="flex h-[320px] items-center justify-center text-sm text-muted-foreground">
                    Loading your chats...
                  </div>
                ) : activeMessages.length ? (
                  <MessageList messages={activeMessages} onRetry={retryLastUserMessage} />
                ) : (
                  <div className="flex h-[320px] flex-col items-center justify-center text-center">
                    <div className="mb-4 rounded-full bg-primary/10 p-4 text-primary">
                      <Sparkles className="h-6 w-6" />
                    </div>
                    <h3 className="text-xl font-semibold">Start with a business question</h3>
                    <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                      Try revenue, refunds, top customers, branch comparisons, or text-note search.
                    </p>
                  </div>
                )}
              </div>

              <ChatInput onSubmit={sendMessage} disabled={streaming} />
            </div>
          </Card>
        </section>

        <div className="lg:sticky lg:top-6 lg:h-[calc(100vh-3rem)]">
          <DebugPanel trace={lastTrace} />
        </div>
      </div>
    </main>
  );
}
