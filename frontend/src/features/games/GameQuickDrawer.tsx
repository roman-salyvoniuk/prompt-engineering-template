import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowUpRight, Check, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GameQuickLogPanel } from "@/features/games/GameQuickLogPanel";
import { useAuth } from "@/hooks/useAuth";
import { useLibrary } from "@/hooks/useLibrary";
import { formatPlayStatus } from "@/lib/format";
import type { Game, PlayStatus } from "@/types";

interface GameQuickDrawerProps {
  game: Game | null;
  onClose: () => void;
  onOpenFullPage: (gameId: string) => void;
}

export function GameQuickDrawer({ game, onClose, onOpenFullPage }: GameQuickDrawerProps) {
  const { isAuthenticated, openLoginModal } = useAuth();
  const { isInLibrary, getEntryForGame, addToLibrary, updateEntry, isMutating } = useLibrary();

  const inLibrary = game ? isInLibrary(game.id) : false;
  const entry = game ? getEntryForGame(game.id) : undefined;

  const handleAdd = async () => {
    if (!game) return;
    if (!isAuthenticated) {
      openLoginModal();
      return;
    }
    try {
      const created = await addToLibrary(game.id);
      if (created) toast.success(`Added ${game.title} to your collection`);
    } catch {
      toast.error(`Could not add ${game.title}.`);
    }
  };

  const handleStatus = async (status: PlayStatus) => {
    if (!entry) return;
    try {
      await updateEntry(entry.id, { status });
      toast.success(`Marked as ${formatPlayStatus(status)}`);
    } catch {
      toast.error("Could not update status.");
    }
  };

  const handleRating = async (rating: number | null) => {
    if (!entry) return;
    try {
      await updateEntry(entry.id, { rating });
      toast.success(rating !== null ? `Rated ${rating}/10` : "Rating cleared");
    } catch {
      toast.error("Could not update rating.");
    }
  };

  const handleFavorite = async () => {
    if (!entry) return;
    try {
      const next = !entry.is_favorite;
      await updateEntry(entry.id, { is_favorite: next });
      toast.success(next ? "Added to favorites" : "Removed from favorites");
    } catch {
      toast.error("Could not update favorite.");
    }
  };

  return (
    <DialogPrimitive.Root open={game !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="dialog-overlay fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]" />
        <DialogPrimitive.Content className="drawer-content fixed inset-y-0 right-0 z-50 flex w-full max-w-[460px] flex-col border-l border-border bg-card text-card-foreground shadow-2xl">
          {game && (
            <>
              <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-muted border-b border-border">
                <img
                  src={game.cover_image || "/fallback-cover.svg"}
                  alt={game.title}
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/fallback-cover.svg";
                  }}
                />
                <DialogPrimitive.Close className="pressable absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-lg bg-black/70 text-white hover:bg-black/85 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <X className="h-4 w-4" />
                  <span className="sr-only">Close quick inspector</span>
                </DialogPrimitive.Close>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain p-6 space-y-6">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {game.genres.map((g) => (
                      <Badge key={g} variant="secondary">
                        {g}
                      </Badge>
                    ))}
                    {inLibrary && entry && (
                      <Badge variant={entry.status}>{formatPlayStatus(entry.status)}</Badge>
                    )}
                  </div>

                  <DialogPrimitive.Title className="font-display text-2xl font-semibold tracking-[-0.03em] leading-tight text-foreground">
                    {game.title}
                  </DialogPrimitive.Title>

                  <DialogPrimitive.Description className="text-sm text-muted-foreground">
                    {game.developer} ·{" "}
                    <span className="font-mono tabular-nums">{game.release_year}</span>
                  </DialogPrimitive.Description>
                </div>

                {inLibrary && entry ? (
                  <GameQuickLogPanel
                    entry={entry}
                    isMutating={isMutating}
                    onStatus={handleStatus}
                    onRating={handleRating}
                    onFavorite={handleFavorite}
                  />
                ) : (
                  <Button
                    type="button"
                    size="lg"
                    disabled={isMutating}
                    onClick={handleAdd}
                    className="w-full"
                  >
                    <Plus className="h-4 w-4" />
                    {isAuthenticated ? "Add to collection" : "Sign in to track game"}
                  </Button>
                )}

                <div className="space-y-2">
                  <h3 className="text-sm font-medium text-foreground">About</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-line">
                    {game.description}
                  </p>
                </div>

                <dl className="border-t border-border pt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Developer</dt>
                    <dd className="font-medium text-foreground text-right">{game.developer}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Release year</dt>
                    <dd className="font-mono tabular-nums font-medium text-foreground">
                      {game.release_year}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Platforms</dt>
                    <dd className="font-medium text-foreground text-right">
                      {game.platforms.join(", ")}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="border-t border-border bg-background/80 p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] flex items-center justify-between gap-3">
                {inLibrary ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    <Check className="h-3.5 w-3.5" />
                    Saved in collection
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">Full notes on details page</span>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onOpenFullPage(game.id);
                    onClose();
                  }}
                >
                  Open full page
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
