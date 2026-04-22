"use client";

import { Pin, PinOff } from "lucide-react";
import { PromptTemplate } from "@/lib/chat/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface StarterPromptsProps {
  templates: PromptTemplate[];
  pinnedTemplateIds: string[];
  onRun: (prompt: string) => Promise<void>;
  onTogglePinned: (templateId: string) => void;
}

export function StarterPrompts({
  templates,
  pinnedTemplateIds,
  onRun,
  onTogglePinned
}: StarterPromptsProps) {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {templates.map((template) => {
        const pinned = pinnedTemplateIds.includes(template.id);
        return (
          <Card
            key={template.id}
            className={cn(
              "group cursor-pointer border-border/70 p-4 transition-all hover:-translate-y-0.5 hover:shadow-glow",
              pinned && "border-primary/40"
            )}
            onClick={() => void onRun(template.prompt)}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
                {template.category}
              </span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={(event) => {
                  event.stopPropagation();
                  onTogglePinned(template.id);
                }}
              >
                {pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
              </Button>
            </div>
            <h3 className="mb-2 font-semibold">{template.title}</h3>
            <p className="text-sm text-muted-foreground">{template.prompt}</p>
          </Card>
        );
      })}
    </div>
  );
}
