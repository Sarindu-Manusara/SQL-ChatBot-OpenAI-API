import fs from "fs";
import path from "path";
import { env } from "@/lib/config/env";

export interface PersistedChat {
  id: string;
  title: string;
  summary: string | null;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PersistedMessage {
  id: string;
  chatId: string;
  role: "user" | "assistant" | "system";
  content: string;
  traceJson: string | null;
  createdAt: string;
}

export interface PersistedQueryLog {
  id: string;
  requestId: string;
  chatId: string | null;
  eventType: string;
  payloadJson: string;
  createdAt: string;
}

export interface AppState {
  chats: PersistedChat[];
  messages: PersistedMessage[];
  queryLogs: PersistedQueryLog[];
  appSettings: Record<string, string>;
}

const STATE_PATH = env.APP_STATE_PATH;
const TEMP_STATE_PATH = `${STATE_PATH}.tmp`;
let cache: AppState | null = null;

function defaultState(): AppState {
  return {
    chats: [],
    messages: [],
    queryLogs: [],
    appSettings: {}
  };
}

function ensureStateFile() {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  if (!fs.existsSync(STATE_PATH)) {
    fs.writeFileSync(STATE_PATH, JSON.stringify(defaultState(), null, 2), "utf8");
  }
}

function readStateFromDisk() {
  ensureStateFile();
  const content = fs.readFileSync(STATE_PATH, "utf8");
  return (content ? JSON.parse(content) : defaultState()) as AppState;
}

export function readAppState() {
  if (!cache) {
    cache = readStateFromDisk();
  }
  return structuredClone(cache);
}

export function writeAppState(nextState: AppState) {
  fs.writeFileSync(TEMP_STATE_PATH, JSON.stringify(nextState, null, 2), "utf8");
  fs.renameSync(TEMP_STATE_PATH, STATE_PATH);
  cache = nextState;
  return structuredClone(nextState);
}

export function mutateAppState(mutator: (draft: AppState) => void | AppState) {
  const draft = readAppState();
  const result = mutator(draft);
  return writeAppState(result ?? draft);
}
