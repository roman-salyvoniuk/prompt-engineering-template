import type * as React from "react";
import { Edit3, Heart, Star, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPlayStatus } from "@/lib/format";
import type { LibraryEntry } from "@/types";

interface LibraryGameCardProps {
  entry: LibraryEntry;
  isMutating: boolean;
  onOpenDetails: (gameId: string) => void;
  onToggleFavorite: (entry: LibraryEntry) => Promise<void>;
  onEdit: (entry: LibraryEntry) => void;
  onRequestRemove: (entry: LibraryEntry) => void;
}

export function LibraryGameCard({
  entry,
  isMutating,
  onOpenDetails,
  onToggleFavorite,
  onEdit,
  onRequestRemove,
}: LibraryGameCardProps) {
  const game = entry.game;
  if (!game) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpenDetails(game.id);
    }
  };

  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`Open ${game.title} details`}
      onClick={() => onOpenDetails(game.id)}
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

        <div className="absolute top-2.5 right-2.5">
          <Badge variant={entry.status} className="bg-background/92 backdrop-blur-[2px] shadow-xs">
            {formatPlayStatus(entry.status)}
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 gap-3.5">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="truncate font-medium">{game.developer}</span>
            <span className="font-mono tabular-nums shrink-0">{game.release_year}</span>
          </div>

          <h2 className="font-display font-semibold text-[15px] leading-snug tracking-[-0.02em] text-foreground line-clamp-1">
            {game.title}
          </h2>

          {entry.notes && (
            <p className="border-l-2 border-border pl-2.5 text-[13px] text-muted-foreground line-clamp-2 leading-relaxed">
              {entry.notes}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-border text-xs">
          {entry.rating !== null ? (
            <span className="inline-flex items-center gap-1 font-mono tabular-nums font-medium text-amber-600 dark:text-amber-400">
              <Star className="h-3.5 w-3.5 fill-current" />
              {entry.rating} / 10
            </span>
          ) : (
            <span className="text-muted-foreground">Unrated</span>
          )}

          <div className="flex items-center gap-0.5">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-pressed={entry.is_favorite}
              aria-label={entry.is_favorite ? `Unfavorite ${game.title}` : `Favorite ${game.title}`}
              title={entry.is_favorite ? "Remove from favorites" : "Mark as favorite"}
              disabled={isMutating}
              className={`h-8 w-8 ${
                entry.is_favorite
                  ? "text-primary-text hover:text-primary-text"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              onClick={async (e) => {
                e.stopPropagation();
                await onToggleFavorite(entry);
              }}
            >
              <Heart className={`h-3.5 w-3.5 ${entry.is_favorite ? "fill-current" : ""}`} />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              aria-label={`Edit ${game.title}`}
              title="Edit status, rating, or notes"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(entry);
              }}
            >
              <Edit3 className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              aria-label={`Remove ${game.title}`}
              title="Remove from collection"
              disabled={isMutating}
              onClick={(e) => {
                e.stopPropagation();
                onRequestRemove(entry);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}
