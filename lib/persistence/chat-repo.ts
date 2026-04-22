import { nanoid } from "nanoid";
import { ChatMessage, ChatSession, QueryTrace } from "@/lib/chat/types";
import {
  mutateAppState,
  PersistedChat,
  PersistedMessage,
  readAppState
} from "@/lib/persistence/sqlite";

function nowIso() {
  return new Date().toISOString();
}

function mapSession(row: PersistedChat): ChatSession {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    pinned: row.pinned,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

function mapMessage(row: PersistedMessage): ChatMessage {
  return {
    id: row.id,
    chatId: row.chatId,
    role: row.role,
    content: row.content,
    createdAt: row.createdAt,
    trace: row.traceJson ? (JSON.parse(row.traceJson) as QueryTrace) : null
  };
}

export const chatRepo = {
  listChats(): ChatSession[] {
    return readAppState()
      .chats.sort((left, right) => {
        if (left.pinned !== right.pinned) {
          return left.pinned ? -1 : 1;
        }
        return right.updatedAt.localeCompare(left.updatedAt);
      })
      .map(mapSession);
  },

  getChat(chatId: string): ChatSession | null {
    const chat = readAppState().chats.find((entry) => entry.id === chatId);
    return chat ? mapSession(chat) : null;
  },

  createChat(initialTitle = "New analysis"): ChatSession {
    const chat: PersistedChat = {
      id: nanoid(),
      title: initialTitle,
      summary: null,
      pinned: false,
      createdAt: nowIso(),
      updatedAt: nowIso()
    };

    mutateAppState((state) => {
      state.chats.unshift(chat);
    });

    return mapSession(chat);
  },

  renameChat(chatId: string, title: string) {
    let updated: PersistedChat | undefined;
    mutateAppState((state) => {
      updated = state.chats.find((chat) => chat.id === chatId);
      if (updated) {
        updated.title = title.trim() || "Untitled chat";
        updated.updatedAt = nowIso();
      }
    });

    return updated ? mapSession(updated) : null;
  },

  deleteChat(chatId: string) {
    mutateAppState((state) => {
      state.chats = state.chats.filter((chat) => chat.id !== chatId);
      state.messages = state.messages.filter((message) => message.chatId !== chatId);
    });
  },

  listMessages(chatId: string): ChatMessage[] {
    return readAppState()
      .messages.filter((entry) => entry.chatId === chatId)
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
      .map(mapMessage);
  },

  addMessage(args: {
    chatId: string;
    role: ChatMessage["role"];
    content: string;
    trace?: QueryTrace | null;
  }): ChatMessage {
    const message: PersistedMessage = {
      id: nanoid(),
      chatId: args.chatId,
      role: args.role,
      content: args.content,
      traceJson: args.trace ? JSON.stringify(args.trace) : null,
      createdAt: nowIso()
    };

    mutateAppState((state) => {
      state.messages.push(message);
      const chat = state.chats.find((entry) => entry.id === args.chatId);
      if (chat) {
        chat.updatedAt = message.createdAt;
        if (chat.title === "New analysis" && args.role === "user") {
          chat.title = args.content.slice(0, 64) || "New analysis";
        }
      }
    });

    return mapMessage(message);
  },

  updateSummary(chatId: string, summary: string | null) {
    mutateAppState((state) => {
      const chat = state.chats.find((entry) => entry.id === chatId);
      if (chat) {
        chat.summary = summary;
        chat.updatedAt = nowIso();
      }
    });
  }
};
