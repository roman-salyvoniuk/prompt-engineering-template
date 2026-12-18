import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AiSetupNoticeProps {
  compact?: boolean;
  model?: string;
  onRetry?: () => void;
}

export function AiSetupNotice({ compact = false, model, onRetry }: AiSetupNoticeProps) {
  return (
    <div
      role="status"
      className={`rounded-xl border border-primary/30 bg-primary/8 text-foreground ${
        compact ? "px-3.5 py-3 text-xs" : "p-4 sm:p-5 text-sm"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <AlertTriangle
            aria-hidden="true"
            className={`shrink-0 text-primary-text mt-0.5 ${compact ? "h-4 w-4" : "h-5 w-5"}`}
          />
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display font-semibold text-foreground">
                Antigravity AI key is not configured
              </p>
              {model && (
                <span className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                  {model}
                </span>
              )}
            </div>
            <p className="text-muted-foreground leading-relaxed">
              Set{" "}
              <code className="rounded bg-card px-1.5 py-0.5 font-mono text-[11px] text-foreground border border-border">
                GEMINI_API_KEY
              </code>{" "}
              in{" "}
              <code className="rounded bg-card px-1.5 py-0.5 font-mono text-[11px] text-foreground border border-border">
                backend/.env
              </code>{" "}
              (see{" "}
              <code className="rounded bg-card px-1.5 py-0.5 font-mono text-[11px] text-foreground border border-border">
                backend/config.example.env
              </code>
              ) and restart the backend server to enable live AI requests.
            </p>
          </div>
        </div>

        {onRetry && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRetry}
            className="shrink-0 self-start h-8 px-3 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Re-check
          </Button>
        )}
      </div>
    </div>
  );
}
