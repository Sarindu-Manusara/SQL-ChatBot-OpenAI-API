import { env } from "@/lib/config/env";
import { mutateAppState, readAppState } from "@/lib/persistence/sqlite";

export interface RuntimeSettings {
  debugMode: boolean;
  semanticSearchEnabled: boolean;
  allowRawSql: boolean;
  routerModel: string;
  analystModel: string;
  summaryModel: string;
}

const SETTINGS_KEY = "runtime_settings";

const defaultRuntimeSettings: RuntimeSettings = {
  debugMode: env.DEBUG_MODE,
  semanticSearchEnabled: env.SEMANTIC_SEARCH_ENABLED,
  allowRawSql: env.ADMIN_ALLOW_RAW_SQL,
  routerModel: env.OPENAI_ROUTER_MODEL,
  analystModel: env.OPENAI_ANALYST_MODEL,
  summaryModel: env.OPENAI_SUMMARY_MODEL
};

export function getRuntimeSettings(): RuntimeSettings {
  const valueJson = readAppState().appSettings[SETTINGS_KEY];
  if (!valueJson) {
    return defaultRuntimeSettings;
  }

  try {
    return {
      ...defaultRuntimeSettings,
      ...JSON.parse(valueJson)
    };
  } catch {
    return defaultRuntimeSettings;
  }
}

export function updateRuntimeSettings(nextValue: Partial<RuntimeSettings>) {
  const current = getRuntimeSettings();
  const merged = { ...current, ...nextValue };

  mutateAppState((state) => {
    state.appSettings[SETTINGS_KEY] = JSON.stringify(merged);
  });

  return merged;
}
