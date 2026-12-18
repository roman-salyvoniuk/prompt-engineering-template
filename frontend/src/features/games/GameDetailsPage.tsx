import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { GameVerdictCard } from "@/features/ai/GameVerdictCard";
import { GameHeroBanner } from "@/features/games/GameHeroBanner";
import { GameTrackingCard } from "@/features/games/GameTrackingCard";
import { useAuth } from "@/hooks/useAuth";
import { useLibrary } from "@/hooks/useLibrary";
import { formatPlayStatus } from "@/lib/format";
import { useGetGameQuery } from "@/store/api/gamesApi";
import { setCurrentView } from "@/store/slices/appSlice";
import type { AppDispatch, RootState } from "@/store/store";
import type { PlayStatus } from "@/types";

export function GameDetailsPage() {
  const dispatch = useDispatch<AppDispatch>();
  const selectedGameId = useSelector((state: RootState) => state.app.selectedGameId);
  const { isAuthenticated, openLoginModal } = useAuth();
  const { isInLibrary, getEntryForGame, addToLibrary, updateEntry, removeEntry, isMutating } =
    useLibrary();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const {
    data: game,
    isLoading,
    isError,
  } = useGetGameQuery(selectedGameId || "", {
    skip: !selectedGameId,
  });

  if (isLoading) {
    return (
      <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10 py-10 animate-pulse space-y-8">
        <div className="h-64 bg-muted rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 h-52 bg-muted rounded-2xl" />
          <div className="lg:col-span-4 h-52 bg-muted rounded-2xl" />
        </div>
      </div>
    );
  }

  if (isError || !game) {
    return (
      <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-semibold">Game not found</h1>
        <p className="text-sm text-muted-foreground">
          The requested title could not be loaded from the catalog.
        </p>
        <Button onClick={() => dispatch(setCurrentView("catalog"))}>Back to catalog</Button>
      </div>
    );
  }

  const inLibrary = isInLibrary(game.id);
  const entry = getEntryForGame(game.id);

  const handleAdd = async (gameId: string) => {
    try {
      const created = await addToLibrary(gameId);
      if (created) toast.success(`Added ${game.title} to your collection`);
    } catch {
      toast.error("Could not add game to your collection.");
    }
  };

  const handleStatusChange = async (newStatus: PlayStatus) => {
    if (!entry) return;
    try {
      await updateEntry(entry.id, { status: newStatus });
      toast.success(`Marked as ${formatPlayStatus(newStatus)}`);
    } catch {
      toast.error("Could not update play status.");
    }
  };

  const handleRatingChange = async (newRating: number | null) => {
    if (!entry) return;
    try {
      await updateEntry(entry.id, { rating: newRating });
      toast.success(newRating !== null ? `Rated ${newRating}/10` : "Rating cleared");
    } catch {
      toast.error("Could not save rating.");
    }
  };

  const handleFavoriteToggle = async () => {
    if (!entry) return;
    try {
      const nextFav = !entry.is_favorite;
      await updateEntry(entry.id, { is_favorite: nextFav });
      toast.success(nextFav ? "Added to favorites" : "Removed from favorites");
    } catch {
      toast.error("Could not update favorite status.");
    }
  };

  const handleNotesSave = async (notes: string) => {
    if (!entry) return;
    try {
      await updateEntry(entry.id, { notes });
      toast.success("Notes saved");
    } catch {
      toast.error("Could not save notes.");
    }
  };

  const handleConfirmedRemove = async () => {
    if (!entry) return;
    try {
      await removeEntry(entry.id);
      toast.success(`Removed ${game.title} from your collection`);
    } catch {
      toast.error("Could not remove game.");
    }
  };

  return (
    <div>
      <GameHeroBanner
        game={game}
        inLibrary={inLibrary}
        entry={entry}
        isAuthenticated={isAuthenticated}
        isMutating={isMutating}
        onBack={() => dispatch(setCurrentView("catalog"))}
        onLoginClick={openLoginModal}
        onAddToLibrary={handleAdd}
      />

      <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-10 items-start">
          <div className="lg:col-span-7 xl:col-span-8 space-y-8">
            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold tracking-tight text-foreground">
                About
              </h2>
              <p className="text-[15px] leading-[1.7] text-muted-foreground max-w-[65ch] whitespace-pre-line">
                {game.description}
              </p>
            </section>

            <dl className="border-t border-b border-border divide-y divide-border">
              <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 text-sm">
                <dt className="text-muted-foreground">Developer</dt>
                <dd className="sm:col-span-2 font-medium text-foreground">{game.developer}</dd>
              </div>
              <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 text-sm">
                <dt className="text-muted-foreground">Release year</dt>
                <dd className="sm:col-span-2 font-mono tabular-nums font-medium text-foreground">
                  {game.release_year}
                </dd>
              </div>
              <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 text-sm">
                <dt className="text-muted-foreground">Genres</dt>
                <dd className="sm:col-span-2 font-medium text-foreground">
                  {game.genres.join(", ")}
                </dd>
              </div>
              <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 text-sm">
                <dt className="text-muted-foreground">Platforms</dt>
                <dd className="sm:col-span-2 font-medium text-foreground">
                  {game.platforms.join(", ")}
                </dd>
              </div>
            </dl>

            <GameVerdictCard
              key={game.id}
              gameId={game.id}
              gameTitle={game.title}
              isAuthenticated={isAuthenticated}
            />
          </div>

          <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24">
            <GameTrackingCard
              isAuthenticated={isAuthenticated}
              inLibrary={inLibrary}
              entry={entry}
              isMutating={isMutating}
              onStatusChange={handleStatusChange}
              onRatingChange={handleRatingChange}
              onFavoriteToggle={handleFavoriteToggle}
              onNotesSave={handleNotesSave}
              onRequestRemove={() => setConfirmOpen(true)}
            />
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Remove from collection?"
        description={`Remove "${game.title}" from your personal collection? The game remains in the catalog.`}
        confirmLabel="Remove game"
        isLoading={isMutating}
        onConfirm={handleConfirmedRemove}
      />
    </div>
  );
}
