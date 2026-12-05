import { ArrowRight, Check, Edit3, Heart, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LibraryEntry, PlayStatus } from "@/types";

interface LibraryBoardViewProps {
  entries: LibraryEntry[];
  isMutating: boolean;
  onOpenDetails: (gameId: string) => void;
  onAdvanceStatus: (entry: LibraryEntry, nextStatus: PlayStatus) => Promise<void>;
  onToggleFavorite: (entry: LibraryEntry) => Promise<void>;
  onEdit: (entry: LibraryEntry) => void;
}

const COLUMNS: {
  status: PlayStatus;
  title: string;
  dotClass: string;
  nextStatus?: PlayStatus;
  nextLabel?: string;
}[] = [
  {
    status: "want_to_play",
    title: "Want to play",
    dotClass: "bg-amber-500",
    nextStatus: "playing",
    nextLabel: "Start playing",
  },
  {
    status: "playing",
    title: "Playing",
    dotClass: "bg-sky-500",
    nextStatus: "completed",
    nextLabel: "Mark completed",
  },
  {
    status: "completed",
    title: "Completed",
    dotClass: "bg-emerald-500",
  },
];

export function LibraryBoardView({
  entries,
  isMutating,
  onOpenDetails,
  onAdvanceStatus,
  onToggleFavorite,
  onEdit,
}: LibraryBoardViewProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
      {COLUMNS.map((col) => {
        const colEntries = entries.filter((e) => e.status === col.status);
        return (
          <section
            key={col.status}
            aria-label={`${col.title} column`}
            className="rounded-2xl border border-border bg-muted/35 p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between px-1.5 py-1">
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className={`h-2 w-2 rounded-full ${col.dotClass}`} />
                <h2 className="font-display text-sm font-semibold text-foreground">{col.title}</h2>
              </div>
              <span className="font-mono tabular-nums text-xs text-muted-foreground">
                {colEntries.length}
              </span>
            </div>

            {colEntries.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-card/40 px-4 py-8 text-center text-xs text-muted-foreground">
                No titles in {col.title.toLowerCase()}.
              </div>
            ) : (
              <div className="space-y-2.5">
                {colEntries.map((entry) => {
                  const game = entry.game;
                  if (!game) return null;
                  return (
                    <article
                      key={entry.id}
                      className="rounded-xl border border-border bg-card overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenDetails(game.id)}
                        className="group flex w-full items-center gap-3 p-3 text-left hover:bg-muted/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      >
                        <img
                          src={game.cover_image || "/fallback-cover.svg"}
                          alt={game.title}
                          className="h-12 w-20 rounded-md object-cover bg-muted shrink-0 cover-frame"
                          loading="lazy"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <h3 className="truncate font-display text-sm font-semibold text-foreground">
                            {game.title}
                          </h3>
                          <p className="truncate text-xs text-muted-foreground">
                            {game.developer} ·{" "}
                            <span className="font-mono tabular-nums">{game.release_year}</span>
                          </p>
                          {entry.rating !== null && (
                            <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[11px] font-medium text-amber-600 dark:text-amber-400">
                              <Star className="h-3 w-3 fill-current" />
                              {entry.rating}/10
                            </span>
                          )}
                        </div>
                      </button>

                      <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2 bg-background/50">
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            disabled={isMutating}
                            aria-pressed={entry.is_favorite}
                            aria-label={
                              entry.is_favorite
                                ? `Unfavorite ${game.title}`
                                : `Favorite ${game.title}`
                            }
                            onClick={() => onToggleFavorite(entry)}
                            className={`h-7 w-7 ${
                              entry.is_favorite ? "text-primary-text" : "text-muted-foreground"
                            }`}
                          >
                            <Heart
                              className={`h-3.5 w-3.5 ${entry.is_favorite ? "fill-current" : ""}`}
                            />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label={`Edit ${game.title}`}
                            onClick={() => onEdit(entry)}
                            className="h-7 w-7 text-muted-foreground hover:text-foreground"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                        </div>

                        {col.nextStatus && col.nextLabel ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isMutating}
                            onClick={() => onAdvanceStatus(entry, col.nextStatus!)}
                            className="h-7 px-2.5 text-xs"
                          >
                            {col.nextStatus === "completed" ? (
                              <Check className="h-3 w-3" />
                            ) : (
                              <ArrowRight className="h-3 w-3" />
                            )}
                            {col.nextLabel}
                          </Button>
                        ) : (
                          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                            Finished
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
