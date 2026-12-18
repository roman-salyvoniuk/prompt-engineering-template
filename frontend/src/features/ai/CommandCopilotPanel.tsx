import { AlertCircle, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { AiReasoningBlock } from "@/features/ai/AiReasoningBlock";
import { CommandCopilotActions } from "@/features/ai/CommandCopilotActions";
import type { CommandCopilotState } from "@/features/ai/useCommandCopilot";
import type { AiCommandMode } from "@/types";

const MODE_LABELS: Record<AiCommandMode, string> = {
  action: "Site action",
  discovery: "Discovery",
  general: "Answer",
};

const STARTER_PROMPTS = [
  "Show PlayStation RPGs sorted by newest",
  "Recommend a short moody indie game for tonight",
  "Give me a 20-minute screen break routine",
];

interface CommandCopilotPanelProps {
  copilot: CommandCopilotState;
  onSelectGame: (gameId: string) => void;
  onRunStarter: (prompt: string) => void;
  onClear: () => void;
}

export function CommandCopilotPanel({
  copilot,
  onSelectGame,
  onRunStarter,
  onClear,
}: CommandCopilotPanelProps) {
  const {
    isConfigured,
    isLoading,
    lastQuery,
    lastResponse: response,
    errorMessage,
    history,
    appliedKeys,
    addingGameId,
    isInLibrary,
    executeAction,
    retryLastPrompt,
    refetchStatus,
  } = copilot;
  const hasSession = Boolean(response || errorMessage || history.length > 0);
  const earlierTurns = response && history.length > 1 ? history.slice(0, -1) : [];

  return (
    <div
      aria-live="polite"
      className="rounded-xl border border-border bg-background/70 p-3 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="h-3.5 w-3.5 text-primary-text shrink-0" />
          <span className="font-display text-xs font-semibold tracking-tight text-foreground">
            Antigravity Copilot
          </span>
          {response && (
            <span className="rounded-md border border-border bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground">
              {MODE_LABELS[response.mode]}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {response?.model_used && (
            <span className="hidden sm:inline font-mono text-[10px] text-muted-foreground">
              {response.model_used}
            </span>
          )}
          {hasSession && (
            <button
              type="button"
              onClick={onClear}
              aria-label="Clear Copilot history"
              className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Trash2 className="h-3 w-3" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {!isConfigured && (
        <div className="rounded-lg border border-border bg-muted/70 px-3 py-2.5 text-xs text-muted-foreground space-y-2">
          <p className="font-medium text-foreground">Gemini API key not configured</p>
          <p>
            Set <code className="font-mono text-[11px] text-foreground">GEMINI_API_KEY</code> in{" "}
            <code className="font-mono text-[11px] text-foreground">backend/.env</code> and restart
            the API server to enable Antigravity Copilot.
          </p>
          <button
            type="button"
            onClick={refetchStatus}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground hover:bg-accent cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Check status</span>
          </button>
        </div>
      )}

      {isLoading && (
        <div className="space-y-2 py-1" role="status">
          <p className="text-xs text-muted-foreground">Asking Antigravity about “{lastQuery}”...</p>
          <div className="h-3 w-4/5 rounded bg-muted" />
          <div className="h-3 w-3/5 rounded bg-muted" />
        </div>
      )}

      {!isLoading && errorMessage && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 space-y-2">
          <div className="flex items-start gap-2 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{errorMessage}</p>
          </div>
          {lastQuery && (
            <button
              type="button"
              onClick={retryLastPrompt}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground hover:bg-accent cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Try again</span>
            </button>
          )}
        </div>
      )}

      {!isLoading && !errorMessage && !response && isConfigured && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            Control GameLibrary, discover verified catalog titles, or ask open-ended questions.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => onRunStarter(prompt)}
                className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-left text-xs text-muted-foreground hover:border-foreground/25 hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      {!isLoading && response && (
        <div className="space-y-3">
          {lastQuery && (
            <p className="text-xs text-muted-foreground truncate">Prompt: “{lastQuery}”</p>
          )}
          <p className="text-sm leading-relaxed text-foreground whitespace-pre-line">
            {response.reply}
          </p>
          <CommandCopilotActions
            actions={response.actions}
            referencedGames={response.referenced_games}
            appliedKeys={appliedKeys}
            addingGameId={addingGameId}
            isInLibrary={isInLibrary}
            onExecuteAction={(action, key) => void executeAction(action, key)}
            onSelectGame={onSelectGame}
          />
          <AiReasoningBlock
            reasoning={response.reasoning}
            thoughtSummary={response.thought_summary}
            label="Copilot reasoning"
            defaultOpen
            compact
          />
        </div>
      )}

      {earlierTurns.length > 0 && (
        <div className="border-t border-border pt-2 space-y-1.5">
          <p className="text-[11px] font-medium text-muted-foreground">
            Recent context ({history.length}/3 turns)
          </p>
          {earlierTurns.map((turn, idx) => (
            <div key={`${turn.query}-${idx}`} className="text-[11px] text-muted-foreground">
              <span className="font-medium text-foreground">{turn.query}:</span>{" "}
              <span className="line-clamp-1">{turn.reply}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
