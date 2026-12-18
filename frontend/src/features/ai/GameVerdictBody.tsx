import { ArrowUpRight, Check, Library, Minus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AiReasoningBlock } from "@/features/ai/AiReasoningBlock";
import type { GameVerdictResponse } from "@/types";

interface GameVerdictBodyProps {
  data: GameVerdictResponse;
  isAuthenticated: boolean;
  onOpenAlternative: (gameId: string) => void;
}

export function GameVerdictBody({
  data,
  isAuthenticated,
  onOpenAlternative,
}: GameVerdictBodyProps) {
  const hasScore = data.match_score !== null && data.match_score !== undefined;
  const clampedScore = hasScore ? Math.min(100, Math.max(0, data.match_score ?? 0)) : 0;

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-3 border-l-2 border-l-primary">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {hasScore && (
              <span className="inline-flex items-center rounded-md bg-primary px-2.5 py-0.5 font-mono tabular-nums text-xs font-semibold text-primary-foreground">
                {clampedScore}% match
              </span>
            )}
            <Badge variant="secondary">{data.match_label}</Badge>
          </div>
          <span className="font-mono text-[11px] text-muted-foreground">{data.model_used}</span>
        </div>

        <h3 className="font-display text-lg font-semibold tracking-[-0.025em] text-foreground leading-snug">
          {data.headline}
        </h3>

        {hasScore && (
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Personal match score"
            aria-valuenow={clampedScore}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="meter-fill h-full w-full rounded-full bg-primary"
              style={{ transform: `scaleX(${clampedScore / 100})` }}
            />
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-background p-4 space-y-2.5">
          <h4 className="font-display text-sm font-semibold text-foreground">Best for</h4>
          <ul className="space-y-2 text-sm text-muted-foreground leading-relaxed">
            {data.best_for.map((item, idx) => (
              <li key={`${item}-${idx}`} className="flex items-start gap-2">
                <Check
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-border bg-background p-4 space-y-2.5">
          <h4 className="font-display text-sm font-semibold text-foreground">Skip if</h4>
          <ul className="space-y-2 text-sm text-muted-foreground leading-relaxed">
            {data.skip_if.map((item, idx) => (
              <li key={`${item}-${idx}`} className="flex items-start gap-2">
                <Minus className="mt-0.5 h-4 w-4 shrink-0 text-primary-text" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {isAuthenticated && data.library_parallels.length > 0 && (
        <div className="rounded-xl border border-border bg-background p-4 space-y-2.5">
          <div className="flex items-center gap-2">
            <Library className="h-4 w-4 text-primary-text" aria-hidden="true" />
            <h4 className="font-display text-sm font-semibold text-foreground">
              Parallels in your collection
            </h4>
          </div>
          <ul className="space-y-1.5 text-sm text-muted-foreground leading-relaxed">
            {data.library_parallels.map((parallel, idx) => (
              <li key={`${parallel}-${idx}`} className="flex items-start gap-2">
                <span
                  aria-hidden="true"
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                />
                <span>{parallel}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {data.similar_alternatives.length > 0 && (
        <div className="space-y-3 pt-1">
          <h4 className="font-display text-sm font-semibold text-foreground">
            Similar catalog alternatives
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {data.similar_alternatives.map((alt) => (
              <button
                key={alt.game.id}
                type="button"
                onClick={() => onOpenAlternative(alt.game.id)}
                className="interactive-card group flex flex-col overflow-hidden rounded-xl border border-border bg-background text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="aspect-[16/9] w-full overflow-hidden bg-muted cover-frame">
                  <img
                    src={alt.game.cover_image || "/fallback-cover.svg"}
                    alt={alt.game.title}
                    className="cover-zoom h-full w-full object-cover"
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = "/fallback-cover.svg";
                    }}
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-1.5">
                      <span className="font-display text-sm font-semibold text-foreground line-clamp-1 group-hover:text-primary-text transition-colors">
                        {alt.game.title}
                      </span>
                      <ArrowUpRight
                        className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-primary-text transition-colors"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                      {alt.angle}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-muted-foreground">
                    {alt.game.release_year}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <AiReasoningBlock
        reasoning={data.reasoning}
        thoughtSummary={data.thought_summary}
        label="Verdict reasoning"
      />
    </div>
  );
}
