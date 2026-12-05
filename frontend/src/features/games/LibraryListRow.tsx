import type * as React from "react";
import { Edit3, Heart, Star, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPlayStatus } from "@/lib/format";
import type { LibraryEntry } from "@/types";

interface LibraryListRowProps {
  entry: LibraryEntry;
  isMutating: boolean;
  onOpenDetails: (gameId: string) => void;
  onToggleFavorite: (entry: LibraryEntry) => Promise<void>;
  onEdit: (entry: LibraryEntry) => void;
  onRequestRemove: (entry: LibraryEntry) => void;
}

export function LibraryListRow({
  entry,
  isMutating,
  onOpenDetails,
  onToggleFavorite,
  onEdit,
  onRequestRemove,
}: LibraryListRowProps) {
  const game = entry.game;
  if (!game) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpenDetails(game.id);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Open ${game.title} details`}
      onClick={() => onOpenDetails(game.id)}
      onKeyDown={handleKeyDown}
      className="interactive-row group flex flex-col sm:flex-row sm:items-center justify-between gap-3 md:grid md:grid-cols-[minmax(0,2.2fr)_140px_90px_130px] md:gap-4 px-4 py-3 bg-card hover:bg-muted/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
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

        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="font-display font-semibold text-sm tracking-[-0.02em] text-foreground truncate">
            {game.title}
          </h2>
          <p className="text-xs text-muted-foreground truncate">
            <span>{game.developer}</span>
            <span className="mx-1.5">·</span>
            <span className="font-mono tabular-nums">{game.release_year}</span>
          </p>
          {entry.notes && (
            <p className="border-l-2 border-border pl-2 text-xs text-muted-foreground line-clamp-1">
              {entry.notes}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center md:justify-start">
        <Badge variant={entry.status}>{formatPlayStatus(entry.status)}</Badge>
      </div>

      <div className="flex items-center justify-between sm:justify-end md:justify-end">
        {entry.rating !== null ? (
          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-xs font-medium text-amber-600 dark:text-amber-400">
            <Star className="h-3.5 w-3.5 fill-current" />
            {entry.rating} / 10
          </span>
        ) : (
          <span className="font-mono text-xs text-muted-foreground">—</span>
        )}
      </div>

      <div className="flex items-center justify-end gap-0.5">
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-pressed={entry.is_favorite}
          aria-label={entry.is_favorite ? `Unfavorite ${game.title}` : `Favorite ${game.title}`}
          disabled={isMutating}
          onClick={async (e) => {
            e.stopPropagation();
            await onToggleFavorite(entry);
          }}
          className={`h-8 w-8 ${
            entry.is_favorite
              ? "text-primary-text hover:text-primary-text"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Heart className={`h-4 w-4 ${entry.is_favorite ? "fill-current" : ""}`} />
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
          <Edit3 className="h-4 w-4" />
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
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
