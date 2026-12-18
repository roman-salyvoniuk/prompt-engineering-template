import { useState } from "react";
import { ChevronDown, GitBranch } from "lucide-react";

interface AiReasoningBlockProps {
  reasoning?: string;
  thoughtSummary?: string | null;
  label?: string;
  defaultOpen?: boolean;
  compact?: boolean;
}

export function AiReasoningBlock({
  reasoning,
  thoughtSummary,
  label = "Evaluation reasoning",
  defaultOpen = true,
  compact = false,
}: AiReasoningBlockProps) {
  const [open, setOpen] = useState(defaultOpen);
  const cleanReasoning = reasoning?.trim() ?? "";
  const cleanThought = thoughtSummary?.trim() ?? "";
  const showThought = Boolean(cleanThought && cleanThought !== cleanReasoning);

  if (!cleanReasoning && !cleanThought) return null;

  return (
    <div
      className={`rounded-xl border border-border bg-muted/40 ${
        compact ? "px-3 py-2 text-xs" : "p-4 text-sm"
      }`}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
      >
        <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.09em] text-primary-text">
          <GitBranch className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-3.5 w-3.5 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className={compact ? "mt-2 space-y-2" : "mt-3 space-y-2.5"}>
          {cleanReasoning && (
            <p
              className={`text-muted-foreground leading-relaxed whitespace-pre-line ${
                compact ? "text-xs" : "text-sm"
              }`}
            >
              {cleanReasoning}
            </p>
          )}
          {showThought && (
            <div className="border-t border-border pt-2 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                Model thinking summary
              </p>
              <p className="text-xs text-muted-foreground/90 leading-relaxed whitespace-pre-line">
                {cleanThought}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
