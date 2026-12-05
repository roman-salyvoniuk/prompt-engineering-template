import { Heart, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LibraryEntry, PlayStatus } from "@/types";

interface GameQuickLogPanelProps {
  entry: LibraryEntry;
  isMutating: boolean;
  onStatus: (status: PlayStatus) => Promise<void>;
  onRating: (rating: number | null) => Promise<void>;
  onFavorite: () => Promise<void>;
}

const QUICK_STATUSES: { id: PlayStatus; label: string }[] = [
  { id: "want_to_play", label: "Want to play" },
  { id: "playing", label: "Playing" },
  { id: "completed", label: "Completed" },
];

export function GameQuickLogPanel({
  entry,
  isMutating,
  onStatus,
  onRating,
  onFavorite,
}: GameQuickLogPanelProps) {
  return (
    <div className="rounded-xl border border-border bg-background p-4 space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">Quick log controls</span>
        <Button
          type="button"
          size="sm"
          variant={entry.is_favorite ? "default" : "outline"}
          aria-pressed={entry.is_favorite}
          disabled={isMutating}
          onClick={onFavorite}
          className="h-7 px-2.5 text-xs"
        >
          <Heart className={`h-3 w-3 ${entry.is_favorite ? "fill-current" : ""}`} />
          {entry.is_favorite ? "Favorited" : "Favorite"}
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {QUICK_STATUSES.map((s) => {
          const active = entry.status === s.id;
          return (
            <button
              key={s.id}
              type="button"
              disabled={isMutating}
              aria-pressed={active}
              onClick={() => onStatus(s.id)}
              className={`pressable rounded-lg border py-2 text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                active
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Rating</span>
          {entry.rating !== null ? (
            <span className="inline-flex items-center gap-1 font-mono tabular-nums font-medium text-amber-600 dark:text-amber-400">
              <Star className="h-3 w-3 fill-current" />
              {entry.rating} / 10
            </span>
          ) : (
            <span className="text-muted-foreground">Unrated</span>
          )}
        </div>
        <div className="grid grid-cols-10 gap-1">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => {
            const selected = entry.rating === score;
            return (
              <button
                key={score}
                type="button"
                disabled={isMutating}
                onClick={() => onRating(selected ? null : score)}
                aria-label={`Rate ${score} out of 10`}
                className={`pressable flex h-8 items-center justify-center rounded-md border font-mono tabular-nums text-xs font-medium cursor-pointer ${
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:border-foreground/30"
                }`}
              >
                {score}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
