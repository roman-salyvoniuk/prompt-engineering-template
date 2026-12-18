import { ArrowUpRight, Check, Clock, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPlayStatus, shortPlatformLabel } from "@/lib/format";
import type { Game, LibraryEntry, VibeMatchPick } from "@/types";

interface VibePickCardProps {
  pick: VibeMatchPick;
  index: number;
  inLibrary: boolean;
  entry?: LibraryEntry;
  isMutating: boolean;
  onOpenGame: (gameId: string) => void;
  onLibraryAction: (game: Game) => void;
}

export function VibePickCard({
  pick,
  index,
  inLibrary,
  entry,
  isMutating,
  onOpenGame,
  onLibraryAction,
}: VibePickCardProps) {
  const { game } = pick;
  const platformsText = game.platforms.slice(0, 3).map(shortPlatformLabel).join(", ");
  const genresText = game.genres.slice(0, 3).join(", ");
  const ordinal = String(index + 1).padStart(2, "0");

  return (
    <article className="interactive-card flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <button
        type="button"
        onClick={() => onOpenGame(game.id)}
        aria-label={`Open ${game.title} details`}
        className="group relative aspect-[16/9] w-full overflow-hidden bg-muted cover-frame text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <img
          src={game.cover_image || "/fallback-cover.svg"}
          alt={game.title}
          className="cover-zoom h-full w-full object-cover"
          loading="lazy"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = "/fallback-cover.svg";
          }}
        />

        <span className="absolute top-3 left-3 rounded-md border border-border bg-background/92 px-2 py-0.5 font-mono tabular-nums text-[11px] font-medium text-foreground backdrop-blur-[2px]">
          {ordinal}
        </span>

        {inLibrary && entry && (
          <div className="absolute top-3 right-3">
            <Badge
              variant={entry.status}
              className="bg-background/92 backdrop-blur-[2px] shadow-xs"
            >
              {formatPlayStatus(entry.status)}
            </Badge>
          </div>
        )}
      </button>

      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-md border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary-text">
              {pick.vibe_tag}
            </span>
            <span className="font-mono tabular-nums text-xs text-muted-foreground">
              {game.release_year}
            </span>
          </div>

          <div className="space-y-1">
            <h3 className="font-display text-lg font-semibold tracking-[-0.025em] text-foreground leading-snug">
              <button
                type="button"
                onClick={() => onOpenGame(game.id)}
                className="text-left hover:text-primary-text transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline"
              >
                {game.title}
              </button>
            </h3>
            <p className="text-xs text-muted-foreground truncate">
              <span className="font-medium text-foreground/85">{game.developer}</span>
              {genresText ? ` · ${genresText}` : ""}
              {platformsText ? ` · ${platformsText}` : ""}
            </p>
          </div>

          <p className="text-sm text-muted-foreground leading-relaxed">{pick.why_it_fits}</p>

          <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs">
            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary-text" aria-hidden="true" />
            <span className="font-mono text-foreground/90 leading-relaxed">
              {pick.ideal_session}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenGame(game.id)}
            className="h-9"
          >
            Open title
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>

          <Button
            type="button"
            size="sm"
            variant={inLibrary ? "secondary" : "default"}
            disabled={isMutating}
            onClick={() => onLibraryAction(game)}
            className="h-9"
          >
            {inLibrary ? (
              <>
                <Check className="h-3.5 w-3.5" />
                In collection
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" />
                Add to collection
              </>
            )}
          </Button>
        </div>
      </div>
    </article>
  );
}
