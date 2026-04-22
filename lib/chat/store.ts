"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { toast } from "sonner";
import { ChatMessage, ChatSession, PromptTemplate, QueryTrace } from "@/lib/chat/types";
import { promptTemplates } from "@/lib/chat/prompt-templates";

interface ChatState {
  sessions: ChatSession[];
  messagesByChat: Record<string, ChatMessage[]>;
  activeChatId: string | null;
  loading: boolean;
  streaming: boolean;
  pinnedTemplateIds: string[];
  lastTrace: QueryTrace | null;
  bootstrap: () => Promise<void>;
  loadChat: (chatId: string) => Promise<void>;
  selectChat: (chatId: string) => Promise<void>;
  createChat: () => Promise<string | null>;
  renameChat: (chatId: string, title: string) => Promise<void>;
  deleteChat: (chatId: string) => Promise<void>;
  sendMessage: (message: string) => Promise<void>;
  retryLastUserMessage: () => Promise<void>;
  togglePinnedTemplate: (templateId: string) => void;
  setLastTrace: (trace: QueryTrace | null) => void;
}

function optimisticMessage(chatId: string, role: ChatMessage["role"], content: string): ChatMessage {
  return {
    id: `temp-${crypto.randomUUID()}`,
    chatId,
    role,
    content,
    createdAt: new Date().toISOString(),
    trace: null
  };
}

async function fetchJson<T>(input: RequestInfo, init?: RequestInit): Promise<T> {
  const response = await fetch(input, init);
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "Request failed.");
  }
  return response.json() as Promise<T>;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      sessions: [],
      messagesByChat: {},
      activeChatId: null,
      loading: false,
      streaming: false,
      pinnedTemplateIds: [],
      lastTrace: null,

      async bootstrap() {
        if (get().loading || get().sessions.length) {
          return;
        }

        set({ loading: true });
        try {
          const result = await fetchJson<{ chats: ChatSession[] }>("/api/chats");
          let sessions = result.chats;
          if (!sessions.length) {
            const createResult = await fetchJson<{ chat: ChatSession }>("/api/chats", {
              method: "POST"
            });
            sessions = [createResult.chat];
          }

          set({
            sessions,
            activeChatId: sessions[0]?.id ?? null
          });

          if (sessions[0]?.id) {
            await get().loadChat(sessions[0].id);
          }
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Unable to load chats.");
        } finally {
          set({ loading: false });
        }
      },

      async loadChat(chatId) {
        const result = await fetchJson<{ chat: ChatSession; messages: ChatMessage[] }>(
          `/api/chats/${chatId}`
        );

        set((state) => ({
          sessions: state.sessions.map((session) =>
            session.id === chatId ? result.chat : session
          ),
          messagesByChat: {
            ...state.messagesByChat,
            [chatId]: result.messages
          }
        }));
      },

      async selectChat(chatId) {
        set({ activeChatId: chatId, lastTrace: null });
        if (!get().messagesByChat[chatId]) {
          await get().loadChat(chatId);
        } else {
          const lastAssistant = [...(get().messagesByChat[chatId] ?? [])]
            .reverse()
            .find((message) => message.role === "assistant" && message.trace);
          set({ lastTrace: lastAssistant?.trace ?? null });
        }
      },

      async createChat() {
        try {
          const result = await fetchJson<{ chat: ChatSession }>("/api/chats", {
            method: "POST"
          });

          set((state) => ({
            sessions: [result.chat, ...state.sessions],
            activeChatId: result.chat.id,
            messagesByChat: {
              ...state.messagesByChat,
              [result.chat.id]: []
            },
            lastTrace: null
          }));
          return result.chat.id;
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Unable to create chat.");
          return null;
        }
      },

      async renameChat(chatId, title) {
        try {
          const result = await fetchJson<{ chat: ChatSession | null }>(`/api/chats/${chatId}`, {
            method: "PATCH",
            headers: {
              "content-type": "application/json"
            },
            body: JSON.stringify({ title })
          });

          if (result.chat) {
            set((state) => ({
              sessions: state.sessions.map((session) =>
                session.id === chatId ? result.chat! : session
              )
            }));
          }
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Unable to rename chat.");
        }
      },

      async deleteChat(chatId) {
        try {
          await fetchJson(`/api/chats/${chatId}`, {
            method: "DELETE"
          });

          const remaining = get().sessions.filter((session) => session.id !== chatId);
          set((state) => {
            const nextMessages = { ...state.messagesByChat };
            delete nextMessages[chatId];
            return {
              sessions: remaining,
              messagesByChat: nextMessages,
              activeChatId: remaining[0]?.id ?? null,
              lastTrace: null
            };
          });

          if (!remaining.length) {
            await get().createChat();
          } else {
            await get().selectChat(remaining[0]!.id);
          }
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Unable to delete chat.");
        }
      },

      async sendMessage(rawMessage) {
        const message = rawMessage.trim();
        if (!message || get().streaming) {
          return;
        }

        let chatId = get().activeChatId;
        if (!chatId) {
          chatId = await get().createChat();
        }
        if (!chatId) {
          return;
        }

        const userMessage = optimisticMessage(chatId, "user", message);
        const assistantPlaceholder = optimisticMessage(chatId, "assistant", "");

        set((state) => ({
          streaming: true,
          messagesByChat: {
            ...state.messagesByChat,
            [chatId!]: [...(state.messagesByChat[chatId!] ?? []), userMessage, assistantPlaceholder]
          }
        }));

        try {
          const response = await fetch("/api/chat", {
            method: "POST",
            headers: {
              "content-type": "application/json"
            },
            body: JSON.stringify({
              chatId,
              message
            })
          });

          if (!response.ok || !response.body) {
            const payload = (await response.json().catch(() => null)) as { error?: string } | null;
            throw new Error(payload?.error ?? "Failed to start chat stream.");
          }

          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let currentTrace: QueryTrace | null = null;

          const updateAssistant = (updater: (message: ChatMessage) => ChatMessage) => {
            set((state) => ({
              messagesByChat: {
                ...state.messagesByChat,
                [chatId!]: (state.messagesByChat[chatId!] ?? []).map((entry) =>
                  entry.id === assistantPlaceholder.id ? updater(entry) : entry
                )
              }
            }));
          };

          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              break;
            }

            buffer += decoder.decode(value, { stream: true });
            const events = buffer.split("\n\n");
            buffer = events.pop() ?? "";

            for (const rawEvent of events) {
              const dataLine = rawEvent
                .split("\n")
                .find((line) => line.startsWith("data: "));
              if (!dataLine) {
                continue;
              }

              const payload = JSON.parse(dataLine.slice(6)) as Record<string, unknown>;
              switch (payload.type) {
                case "session":
                  break;
                case "trace":
                  currentTrace = payload.trace as QueryTrace;
                  set({ lastTrace: currentTrace });
                  updateAssistant((entry) => ({
                    ...entry,
                    trace: currentTrace
                  }));
                  break;
                case "delta":
                  updateAssistant((entry) => ({
                    ...entry,
                    content: entry.content + String(payload.delta ?? ""),
                    trace: currentTrace
                  }));
                  break;
                case "done": {
                  const finalMessage = payload.message as ChatMessage;
                  set((state) => ({
                    sessions: state.sessions.map((session) =>
                      session.id === chatId
                        ? {
                            ...session,
                            updatedAt: finalMessage.createdAt,
                            title:
                              session.title === "New analysis"
                                ? message.slice(0, 64)
                                : session.title
                          }
                        : session
                    ),
                    messagesByChat: {
                      ...state.messagesByChat,
                      [chatId!]: (state.messagesByChat[chatId!] ?? []).map((entry) =>
                        entry.id === assistantPlaceholder.id ? finalMessage : entry
                      )
                    },
                    lastTrace: finalMessage.trace ?? currentTrace
                  }));
                  break;
                }
                case "error":
                  throw new Error(String(payload.error ?? "Assistant stream failed."));
              }
            }
          }
        } catch (error) {
          set((state) => ({
            messagesByChat: {
              ...state.messagesByChat,
              [chatId!]: (state.messagesByChat[chatId!] ?? []).map((entry) =>
                entry.id === assistantPlaceholder.id
                  ? {
                      ...entry,
                      content:
                        error instanceof Error
                          ? error.message
                          : "The assistant could not complete the request."
                    }
                  : entry
              )
            }
          }));
          toast.error(error instanceof Error ? error.message : "Assistant request failed.");
        } finally {
          set({ streaming: false });
        }
      },

      async retryLastUserMessage() {
        const chatId = get().activeChatId;
        if (!chatId) {
          return;
        }
        const messages = get().messagesByChat[chatId] ?? [];
        const lastUser = [...messages].reverse().find((message) => message.role === "user");
        if (lastUser) {
          await get().sendMessage(lastUser.content);
        }
      },

      togglePinnedTemplate(templateId) {
        set((state) => ({
          pinnedTemplateIds: state.pinnedTemplateIds.includes(templateId)
            ? state.pinnedTemplateIds.filter((id) => id !== templateId)
            : [...state.pinnedTemplateIds, templateId]
        }));
      },

      setLastTrace(trace) {
        set({ lastTrace: trace });
      }
    }),
    {
      name: "sqlchat-ai-client",
      partialize: (state) => ({
        pinnedTemplateIds: state.pinnedTemplateIds
      })
    }
  )
);

export function getOrderedTemplates(pinnedTemplateIds: string[]): PromptTemplate[] {
  const pinned = promptTemplates.filter((template) => pinnedTemplateIds.includes(template.id));
  const others = promptTemplates.filter((template) => !pinnedTemplateIds.includes(template.id));
  return [...pinned, ...others];
}
