"use client";

import { rowsToCsv } from "@/lib/export/csv";
import { Button } from "@/components/ui/button";

interface ResultTableProps {
  rows: Array<Record<string, unknown>>;
}

function download(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function ResultTable({ rows }: ResultTableProps) {
  if (!rows.length) {
    return (
      <div className="rounded-2xl border border-dashed border-border/80 p-4 text-sm text-muted-foreground">
        No tabular preview is available for this response.
      </div>
    );
  }

  const headers = Object.keys(rows[0]!);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => download("sqlchat-result.csv", rowsToCsv(rows), "text/csv")}
        >
          Export CSV
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            download(
              "sqlchat-result.json",
              JSON.stringify(rows, null, 2),
              "application/json"
            )
          }
        >
          Download JSON
        </Button>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border/70">
        <div className="max-h-[300px] overflow-auto">
          <table className="min-w-full divide-y divide-border text-sm">
            <thead className="bg-secondary/70">
              <tr>
                {headers.map((header) => (
                  <th
                    key={header}
                    className="px-4 py-3 text-left font-medium text-muted-foreground"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card/60">
              {rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {headers.map((header) => (
                    <td key={header} className="px-4 py-3 align-top">
                      {String(row[header] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
