"use client";

import { useEffect, useState } from "react";
import { RefreshCcw, Save, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

interface AdminStatusPayload {
  env: {
    nodeEnv: string;
    demoMode: boolean;
    catalogPath: string;
    semanticEnabled: boolean;
    redisConfigured: boolean;
  };
  runtimeSettings: {
    debugMode: boolean;
    semanticSearchEnabled: boolean;
    allowRawSql: boolean;
    routerModel: string;
    analystModel: string;
    summaryModel: string;
  };
  catalogStatus: {
    sourceCount: number;
    allowedSourceCount: number;
  };
  dbStatus: {
    ok: boolean;
    mode: string;
  };
  semanticStatus: {
    enabled: boolean;
    backend: string;
    documentCount: number;
  };
  openAiStatus: {
    ok: boolean;
    model?: string;
    error?: string;
  };
}

export function AdminConsole() {
  const [status, setStatus] = useState<AdminStatusPayload | null>(null);
  const [catalogContent, setCatalogContent] = useState("");
  const [logs, setLogs] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [schemaPreview, setSchemaPreview] = useState<string>("");
  const [settings, setSettings] = useState({
    debugMode: true,
    semanticSearchEnabled: false,
    allowRawSql: false,
    routerModel: "gpt-5.4-mini",
    analystModel: "gpt-5.4",
    summaryModel: "gpt-5.4-mini"
  });

  async function load() {
    setLoading(true);
    try {
      const [statusResult, catalogResult, logsResult] = await Promise.all([
        fetch("/api/admin/status").then((response) => response.json()),
        fetch("/api/admin/catalog").then((response) => response.json()),
        fetch("/api/admin/logs").then((response) => response.json())
      ]);
      setStatus(statusResult);
      setCatalogContent(catalogResult.content);
      setLogs(logsResult.logs);
      setSettings(statusResult.runtimeSettings);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load admin status.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  async function saveCatalog() {
    try {
      await fetch("/api/admin/catalog", {
        method: "PUT",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({ content: catalogContent })
      });
      toast.success("Catalog saved");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save catalog.");
    }
  }

  async function saveSettings() {
    try {
      await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify(settings)
      });
      toast.success("Settings updated");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save settings.");
    }
  }

  async function runIntrospection() {
    try {
      const response = await fetch("/api/admin/introspect", {
        method: "POST"
      });
      const payload = await response.json();
      setSchemaPreview(JSON.stringify(payload, null, 2));
      toast.success("Schema introspection completed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Schema introspection failed.");
    }
  }

  async function clearCache() {
    await fetch("/api/admin/cache", {
      method: "POST"
    });
    toast.success("Cache cleared");
  }

  if (loading && !status) {
    return (
      <main className="min-h-screen p-6">
        <div className="mx-auto max-w-7xl rounded-[32px] border border-border/70 bg-card/85 p-8">
          <p className="text-sm text-muted-foreground">Loading admin console...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen p-4 md:p-6">
      <div className="mx-auto max-w-7xl space-y-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <p className="mb-2 text-xs uppercase tracking-[0.24em] text-primary">SQLChat AI</p>
              <CardTitle className="text-3xl">Admin Console</CardTitle>
            </div>
            <Button variant="outline" onClick={() => void load()}>
              <RefreshCcw className="h-4 w-4" />
              Refresh
            </Button>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-4">
              <StatusCard label="Database" value={status?.dbStatus.mode ?? "-"} ok={status?.dbStatus.ok} />
              <StatusCard label="OpenAI" value={status?.openAiStatus.model ?? "Not ready"} ok={status?.openAiStatus.ok} />
              <StatusCard
                label="Catalog"
                value={`${status?.catalogStatus.allowedSourceCount ?? 0}/${status?.catalogStatus.sourceCount ?? 0} allowed`}
                ok={(status?.catalogStatus.allowedSourceCount ?? 0) > 0}
              />
              <StatusCard
                label="Semantic Store"
                value={`${status?.semanticStatus.backend ?? "-"} · ${status?.semanticStatus.documentCount ?? 0} docs`}
                ok={status?.semanticStatus.enabled}
              />
            </div>
          </CardContent>
        </Card>

        <Tabs defaultValue="settings">
          <TabsList>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="catalog">Catalog</TabsTrigger>
            <TabsTrigger value="introspection">Introspection</TabsTrigger>
            <TabsTrigger value="logs">Logs</TabsTrigger>
          </TabsList>

          <TabsContent value="settings">
            <Card>
              <CardHeader>
                <CardTitle>Runtime Controls</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid gap-4 md:grid-cols-2">
                  <LabeledInput
                    label="Router model"
                    value={settings.routerModel}
                    onChange={(value) => setSettings((current) => ({ ...current, routerModel: value }))}
                  />
                  <LabeledInput
                    label="Analyst model"
                    value={settings.analystModel}
                    onChange={(value) => setSettings((current) => ({ ...current, analystModel: value }))}
                  />
                  <LabeledInput
                    label="Summary model"
                    value={settings.summaryModel}
                    onChange={(value) => setSettings((current) => ({ ...current, summaryModel: value }))}
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <ToggleChip
                    active={settings.debugMode}
                    label="Debug mode"
                    onClick={() =>
                      setSettings((current) => ({ ...current, debugMode: !current.debugMode }))
                    }
                  />
                  <ToggleChip
                    active={settings.semanticSearchEnabled}
                    label="Semantic search"
                    onClick={() =>
                      setSettings((current) => ({
                        ...current,
                        semanticSearchEnabled: !current.semanticSearchEnabled
                      }))
                    }
                  />
                  <ToggleChip
                    active={settings.allowRawSql}
                    label="Allow raw SQL"
                    onClick={() =>
                      setSettings((current) => ({ ...current, allowRawSql: !current.allowRawSql }))
                    }
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => void saveSettings()}>
                    <Save className="h-4 w-4" />
                    Save settings
                  </Button>
                  <Button variant="outline" onClick={() => void clearCache()}>
                    <Trash2 className="h-4 w-4" />
                    Clear cache
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="catalog">
            <Card>
              <CardHeader>
                <CardTitle>Catalog Editor</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  value={catalogContent}
                  onChange={(event) => setCatalogContent(event.target.value)}
                  className="min-h-[480px] font-mono text-xs"
                />
                <Button onClick={() => void saveCatalog()}>
                  <Save className="h-4 w-4" />
                  Save catalog
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="introspection">
            <Card>
              <CardHeader>
                <CardTitle>Schema Introspection</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button onClick={() => void runIntrospection()}>
                  <ShieldCheck className="h-4 w-4" />
                  Run introspection
                </Button>
                <Textarea
                  value={schemaPreview}
                  onChange={(event) => setSchemaPreview(event.target.value)}
                  className="min-h-[480px] font-mono text-xs"
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="logs">
            <Card>
              <CardHeader>
                <CardTitle>Query & Tool Logs</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {logs.map((log) => (
                  <div key={String(log.id)} className="rounded-2xl border border-border/70 p-4">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{String(log.eventType)}</Badge>
                      <Badge variant="outline">{String(log.createdAt)}</Badge>
                    </div>
                    <pre className="overflow-auto whitespace-pre-wrap text-xs text-muted-foreground">
                      {JSON.stringify(log.payload, null, 2)}
                    </pre>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}

function StatusCard({
  label,
  value,
  ok
}: {
  label: string;
  value: string;
  ok?: boolean;
}) {
  return (
    <div className="rounded-[28px] border border-border/70 bg-secondary/35 p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{label}</span>
        <Badge variant={ok ? "success" : "warning"}>{ok ? "OK" : "Check"}</Badge>
      </div>
      <p className="text-lg font-semibold">{value}</p>
    </div>
  );
}

function LabeledInput({
  label,
  value,
  onChange
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="space-y-2 text-sm">
      <span className="font-medium">{label}</span>
      <Input value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function ToggleChip({
  active,
  label,
  onClick
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
        active
          ? "border-primary/40 bg-primary/10 text-primary"
          : "border-border bg-card text-muted-foreground"
      }`}
    >
      {label}
    </button>
  );
}
