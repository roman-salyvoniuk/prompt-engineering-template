import { Compass, Moon, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AiReasoningBlock } from "@/features/ai/AiReasoningBlock";
import { VibePickCard } from "@/features/ai/VibePickCard";
import type { Game, LibraryEntry, VibeMatchResponse } from "@/types";

interface AiLabResultsProps {
  data?: VibeMatchResponse;
  isLoading: boolean;
  errorMessage: string | null;
  isMutating: boolean;
  isInLibrary: (gameId: string) => boolean;
  getEntryForGame: (gameId: string) => LibraryEntry | undefined;
  onRetry: () => void;
  onOpenGame: (gameId: string) => void;
  onLibraryAction: (game: Game) => void;
}

export function AiLabResults({
  data,
  isLoading,
  errorMessage,
  isMutating,
  isInLibrary,
  getEntryForGame,
  onRetry,
  onOpenGame,
  onLibraryAction,
}: AiLabResultsProps) {
  if (isLoading) {
    return (
      <section
        aria-label="Curating game picks"
        className="space-y-6 animate-pulse motion-reduce:animate-none"
      >
        <div className="h-28 rounded-2xl border border-border bg-muted/60" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((slot) => (
            <div key={slot} className="h-[410px] rounded-2xl border border-border bg-muted/60" />
          ))}
        </div>
      </section>
    );
  }

  if (errorMessage) {
    return (
      <section
        role="alert"
        className="rounded-2xl border border-destructive/30 bg-destructive/10 p-6 sm:p-8 text-center space-y-3"
      >
        <p className="font-display font-semibold text-base text-destructive">
          Could not curate matches
        </p>
        <p className="text-sm text-muted-foreground max-w-lg mx-auto">{errorMessage}</p>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" />
          Try again
        </Button>
      </section>
    );
  }

  if (!data) {
    return (
      <section className="rounded-2xl border border-border bg-card p-8 sm:p-10 text-center space-y-3">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-secondary text-foreground">
          <Compass className="h-5 w-5 text-primary-text" aria-hidden="true" />
        </div>
        <h2 className="font-display text-lg font-semibold tracking-tight text-foreground">
          Start with a mood, film, album, or play window
        </h2>
        <p className="text-sm text-muted-foreground max-w-xl mx-auto leading-relaxed">
          Pick one of the presets above or write in English or Ukrainian. Antigravity evaluates a
          grounded shortlist from the 2,279-game catalog and returns verified titles you can open or
          save directly.
        </p>
      </section>
    );
  }

  if (data.picks.length === 0) {
    return (
      <section className="rounded-2xl border border-border bg-card p-8 text-center space-y-3">
        <h2 className="font-display text-lg font-semibold tracking-tight text-foreground">
          No verified catalog matches returned
        </h2>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          Try broadening the platform filter, disabling library exclusion, or describing a slightly
          wider mood.
        </p>
      </section>
    );
  }

  return (
    <section aria-label="Curated game recommendations" className="space-y-6">
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-2 border-l-2 border-primary pl-4">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.1em] text-primary-text">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Curator note
          </div>
          <p className="text-sm sm:text-[15px] text-foreground leading-relaxed">
            {data.curator_note}
          </p>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-border bg-muted/50 p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
              <Moon className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
              Evening ritual
            </span>
            <span className="font-mono text-[11px] text-muted-foreground truncate">
              {data.model_used}
            </span>
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed">{data.evening_ritual}</p>
        </div>
      </div>

      <AiReasoningBlock
        reasoning={data.reasoning}
        thoughtSummary={data.thought_summary}
        label="Curator reasoning"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {data.picks.map((pick, index) => (
          <VibePickCard
            key={pick.game.id}
            pick={pick}
            index={index}
            inLibrary={isInLibrary(pick.game.id)}
            entry={getEntryForGame(pick.game.id)}
            isMutating={isMutating}
            onOpenGame={onOpenGame}
            onLibraryAction={onLibraryAction}
          />
        ))}
      </div>
    </section>
  );
}
