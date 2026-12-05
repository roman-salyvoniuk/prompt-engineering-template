import type * as React from "react";
import { Check, Heart, Plus, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPlayStatus, shortPlatformLabel } from "@/lib/format";
import type { Game, LibraryEntry } from "@/types";

interface GameListRowProps {
  game: Game;
  inLibrary: boolean;
  entry?: LibraryEntry;
  onCardClick: (gameId: string) => void;
  onLibraryAction: (e: React.MouseEvent, game: Game) => void;
}

export function GameListRow({
  game,
  inLibrary,
  entry,
  onCardClick,
  onLibraryAction,
}: GameListRowProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onCardClick(game.id);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`View details for ${game.title}`}
      onClick={() => onCardClick(game.id)}
      onKeyDown={handleKeyDown}
      className="interactive-row group flex items-center justify-between gap-3 md:grid md:grid-cols-[minmax(0,2.3fr)_minmax(0,1.1fr)_130px_76px_104px] md:gap-4 px-4 py-3 bg-card hover:bg-muted/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="w-20 sm:w-24 aspect-[16/10] rounded-lg overflow-hidden bg-muted cover-frame shrink-0">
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
        </div>

        <div className="min-w-0 space-y-1 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display font-semibold text-sm tracking-[-0.02em] text-foreground truncate">
              {game.title}
            </h2>
            {inLibrary && entry?.is_favorite && (
              <Heart
                aria-label="Favorited"
                className="h-3.5 w-3.5 text-primary-text fill-current shrink-0"
              />
            )}
            {inLibrary && entry && (
              <Badge variant={entry.status} className="py-0 text-[11px]">
                {formatPlayStatus(entry.status)}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground truncate md:hidden">
            {game.developer} · {game.release_year}
          </p>
          <p className="hidden md:block text-xs text-muted-foreground truncate">
            {game.genres.slice(0, 3).join(", ")}
          </p>
        </div>
      </div>

      <div className="hidden md:block min-w-0">
        <p className="truncate text-sm text-foreground/85">{game.developer}</p>
      </div>

      <div className="hidden md:block min-w-0">
        <p className="truncate text-xs text-muted-foreground">
          {game.platforms.slice(0, 2).map(shortPlatformLabel).join(", ")}
        </p>
      </div>

      <div className="hidden md:flex items-center justify-end gap-1 font-mono tabular-nums text-xs text-muted-foreground">
        {inLibrary && entry?.rating !== null && entry?.rating !== undefined ? (
          <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-medium">
            <Star className="h-3 w-3 fill-current" />
            {entry.rating}
          </span>
        ) : (
          <span>{game.release_year}</span>
        )}
      </div>

      <div className="flex items-center justify-end shrink-0">
        <Button
          type="button"
          size="sm"
          variant={inLibrary ? "secondary" : "outline"}
          aria-label={inLibrary ? `Edit ${game.title} in library` : `Add ${game.title} to library`}
          className="h-8 px-3 text-xs"
          onClick={(e) => onLibraryAction(e, game)}
        >
          {inLibrary ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Saved
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              Add
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
