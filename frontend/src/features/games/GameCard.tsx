import type * as React from "react";
import { Check, Heart, Plus, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPlayStatus, shortPlatformLabel } from "@/lib/format";
import type { Game, LibraryEntry } from "@/types";

interface GameCardProps {
  game: Game;
  inLibrary: boolean;
  entry?: LibraryEntry;
  onCardClick: (gameId: string) => void;
  onLibraryAction: (e: React.MouseEvent, game: Game) => void;
}

export function GameCard({ game, inLibrary, entry, onCardClick, onLibraryAction }: GameCardProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onCardClick(game.id);
    }
  };

  const platformsText = game.platforms.slice(0, 2).map(shortPlatformLabel).join(", ");
  const genresText = game.genres.slice(0, 2).join(", ");

  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`View details for ${game.title}`}
      onClick={() => onCardClick(game.id)}
      onKeyDown={handleKeyDown}
      className="interactive-card group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="aspect-[16/9] w-full overflow-hidden bg-muted relative cover-frame">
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

        {inLibrary && entry && (
          <div className="absolute top-2.5 right-2.5">
            <Badge
              variant={entry.status}
              className="bg-background/92 backdrop-blur-[2px] shadow-xs"
            >
              {formatPlayStatus(entry.status)}
            </Badge>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 gap-3.5">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="truncate font-medium">{game.developer}</span>
            <span className="font-mono tabular-nums shrink-0">{game.release_year}</span>
          </div>

          <h2 className="font-display text-[15px] font-semibold leading-snug tracking-[-0.02em] text-foreground line-clamp-1">
            {game.title}
          </h2>

          <p className="text-[13px] text-muted-foreground line-clamp-2 leading-relaxed">
            {game.description}
          </p>
        </div>

        <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 text-xs text-muted-foreground">
            <span className="truncate">
              {genresText}
              {platformsText ? ` · ${platformsText}` : ""}
            </span>
            {inLibrary && entry?.is_favorite && (
              <Heart
                aria-label="Favorited"
                className="h-3.5 w-3.5 shrink-0 text-primary-text fill-current"
              />
            )}
            {inLibrary && entry?.rating !== null && entry?.rating !== undefined && (
              <span className="inline-flex items-center gap-0.5 shrink-0 font-mono tabular-nums text-xs font-medium text-amber-600 dark:text-amber-400">
                <Star className="h-3 w-3 fill-current" />
                {entry.rating}
              </span>
            )}
          </div>

          <Button
            type="button"
            size="sm"
            variant={inLibrary ? "secondary" : "outline"}
            aria-label={
              inLibrary ? `Edit ${game.title} in library` : `Add ${game.title} to library`
            }
            className="h-8 px-3 text-xs shrink-0"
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
    </article>
  );
}
