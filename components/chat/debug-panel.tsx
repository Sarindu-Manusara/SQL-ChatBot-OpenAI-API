"use client";

import { Copy, DatabaseZap, Gauge, Search } from "lucide-react";
import { toast } from "sonner";
import { QueryTrace } from "@/lib/chat/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResultTable } from "@/components/chat/result-table";

interface DebugPanelProps {
  trace: QueryTrace | null;
}

export function DebugPanel({ trace }: DebugPanelProps) {
  if (!trace) {
    return (
      <Card className="h-full">
        <CardHeader>
          <CardTitle>Analysis</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Ask a question to see tool usage, SQL, timing, and preview rows.
        </CardContent>
      </Card>
    );
  }

  const copy = async (value: string, label: string) => {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  };

  return (
    <Card className="h-full">
      <CardHeader className="space-y-4">
        <div className="flex items-center justify-between">
          <CardTitle>Analysis</CardTitle>
          <Badge variant="outline">{trace.route}</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          {trace.tools.length ? (
            trace.tools.map((tool) => (
              <Badge key={tool} variant="secondary">
                {tool}
              </Badge>
            ))
          ) : (
            <Badge variant="outline">No server tools used</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-secondary/55 p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium">
              <Gauge className="h-4 w-4" />
              Timing
            </div>
            <p className="text-2xl font-semibold">{trace.durationMs ?? 0} ms</p>
          </div>
          <div className="rounded-2xl bg-secondary/55 p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium">
              <DatabaseZap className="h-4 w-4" />
              Rows
            </div>
            <p className="text-2xl font-semibold">{trace.rowCount ?? 0}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Badge variant={trace.cacheStatus === "hit" ? "success" : "warning"}>
            Cache: {trace.cacheStatus ?? "bypass"}
          </Badge>
          {trace.semanticHits ? (
            <Badge variant="default">
              <Search className="mr-1 h-3.5 w-3.5" />
              Semantic hits: {trace.semanticHits}
            </Badge>
          ) : null}
          {(trace.sources ?? []).map((source) => (
            <Badge key={source} variant="outline">
              {source}
            </Badge>
          ))}
        </div>

        {trace.sql ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Generated SQL</h3>
              <Button size="sm" variant="outline" onClick={() => copy(trace.sql!, "SQL")}>
                <Copy className="h-4 w-4" />
                Copy SQL
              </Button>
            </div>
            <pre className="overflow-auto rounded-2xl border border-border/70 bg-slate-950 p-4 text-xs text-slate-100">
              <code>{trace.sql}</code>
            </pre>
          </div>
        ) : null}

        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Result Preview</h3>
          <ResultTable rows={trace.resultPreview ?? []} />
        </div>

        {trace.semanticPreview?.length ? (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Semantic Matches</h3>
            <div className="space-y-2">
              {trace.semanticPreview.map((match, index) => (
                <div key={index} className="rounded-2xl border border-border/70 bg-secondary/30 p-3 text-sm">
                  <pre className="whitespace-pre-wrap font-sans text-sm">
                    {JSON.stringify(match, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {trace.warnings?.length ? (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Warnings</h3>
            <div className="space-y-2">
              {trace.warnings.map((warning) => (
                <div
                  key={warning}
                  className="rounded-2xl border border-amber-300/60 bg-amber-100/70 p-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                >
                  {warning}
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
