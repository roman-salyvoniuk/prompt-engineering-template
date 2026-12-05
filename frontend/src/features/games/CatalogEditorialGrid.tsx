import type * as React from "react";
import { Check, Heart, Plus, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GameCard } from "@/features/games/GameCard";
import { GameListRow } from "@/features/games/GameListRow";
import { formatPlayStatus, shortPlatformLabel } from "@/lib/format";
import type { Game, LibraryEntry } from "@/types";

interface CatalogEditorialGridProps {
  games: Game[];
  showLeadPair: boolean;
  isFetching: boolean;
  isInLibrary: (gameId: string) => boolean;
  getEntryForGame: (gameId: string) => LibraryEntry | undefined;
  onCardClick: (game: Game) => void;
  onLibraryAction: (e: React.MouseEvent, game: Game) => void;
}

function EditorialLeadCard({
  game,
  featured,
  inLibrary,
  entry,
  onCardClick,
  onLibraryAction,
}: {
  game: Game;
  featured: boolean;
  inLibrary: boolean;
  entry?: LibraryEntry;
  onCardClick: (game: Game) => void;
  onLibraryAction: (e: React.MouseEvent, game: Game) => void;
}) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onCardClick(game);
    }
  };

  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`Inspect ${game.title}`}
      onClick={() => onCardClick(game)}
      onKeyDown={handleKeyDown}
      className={`interactive-card group flex flex-col overflow-hidden rounded-2xl border border-border bg-card cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        featured ? "xl:col-span-7" : "xl:col-span-5"
      }`}
    >
      <div
        className={`w-full overflow-hidden bg-muted relative cover-frame ${
          featured ? "aspect-[16/9]" : "aspect-[16/10]"
        }`}
      >
        <img
          src={game.cover_image || "/fallback-cover.svg"}
          alt={game.title}
          className="cover-zoom h-full w-full object-cover"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = "/fallback-cover.svg";
          }}
        />
        {inLibrary && entry && (
          <div className="absolute top-3 right-3">
            <Badge variant={entry.status} className="bg-background/92 backdrop-blur-[2px]">
              {formatPlayStatus(entry.status)}
            </Badge>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-5 gap-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="truncate font-medium">{game.developer}</span>
            <span className="font-mono tabular-nums shrink-0">{game.release_year}</span>
          </div>

          <h2
            className={`font-display font-semibold tracking-[-0.03em] leading-snug text-foreground line-clamp-1 ${
              featured ? "text-xl sm:text-2xl" : "text-lg sm:text-xl"
            }`}
          >
            {game.title}
          </h2>

          <p className="text-sm text-muted-foreground leading-relaxed line-clamp-2 max-w-[60ch]">
            {game.description}
          </p>
        </div>

        <div className="pt-3.5 border-t border-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0 text-xs text-muted-foreground">
            <span className="truncate">
              {game.genres.slice(0, 2).join(", ")} ·{" "}
              {game.platforms.slice(0, 3).map(shortPlatformLabel).join(", ")}
            </span>
            {inLibrary && entry?.is_favorite && (
              <Heart className="h-3.5 w-3.5 shrink-0 text-primary-text fill-current" />
            )}
            {inLibrary && entry?.rating !== null && entry?.rating !== undefined && (
              <span className="inline-flex items-center gap-0.5 shrink-0 font-mono tabular-nums font-medium text-amber-600 dark:text-amber-400">
                <Star className="h-3 w-3 fill-current" />
                {entry.rating}
              </span>
            )}
          </div>

          <Button
            type="button"
            size="sm"
            variant={inLibrary ? "secondary" : "outline"}
            onClick={(e) => onLibraryAction(e, game)}
            className="h-8 px-3.5 text-xs shrink-0"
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

export function CatalogEditorialGrid({
  games,
  showLeadPair,
  isFetching,
  isInLibrary,
  getEntryForGame,
  onCardClick,
  onLibraryAction,
}: CatalogEditorialGridProps) {
  const leadGames = showLeadPair && games.length >= 2 ? games.slice(0, 2) : [];
  const gridGames = showLeadPair && games.length >= 2 ? games.slice(2) : games;

  return (
    <div
      className={`space-y-5 transition-opacity duration-150 ${isFetching ? "opacity-65" : "opacity-100"}`}
    >
      {leadGames.length === 2 && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          <EditorialLeadCard
            game={leadGames[0]}
            featured
            inLibrary={isInLibrary(leadGames[0].id)}
            entry={getEntryForGame(leadGames[0].id)}
            onCardClick={onCardClick}
            onLibraryAction={onLibraryAction}
          />
          <EditorialLeadCard
            game={leadGames[1]}
            featured={false}
            inLibrary={isInLibrary(leadGames[1].id)}
            entry={getEntryForGame(leadGames[1].id)}
            onCardClick={onCardClick}
            onLibraryAction={onLibraryAction}
          />
        </div>
      )}

      {gridGames.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {gridGames.map((game) => (
            <GameCard
              key={game.id}
              game={game}
              inLibrary={isInLibrary(game.id)}
              entry={getEntryForGame(game.id)}
              onCardClick={() => onCardClick(game)}
              onLibraryAction={onLibraryAction}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function CatalogIndexTable({
  games,
  isFetching,
  isInLibrary,
  getEntryForGame,
  onCardClick,
  onLibraryAction,
}: Omit<CatalogEditorialGridProps, "showLeadPair">) {
  return (
    <div
      className={`rounded-xl border border-border bg-card overflow-hidden transition-opacity duration-150 ${
        isFetching ? "opacity-65" : "opacity-100"
      }`}
    >
      <div className="hidden md:grid md:grid-cols-[minmax(0,2.3fr)_minmax(0,1.1fr)_130px_76px_104px] gap-4 px-4 py-3 border-b border-border bg-muted/50 text-xs font-medium text-muted-foreground">
        <span>Title</span>
        <span>Developer</span>
        <span>Platforms</span>
        <span className="text-right">Year / Score</span>
        <span className="text-right">Collection</span>
      </div>
      <div className="divide-y divide-border">
        {games.map((game) => (
          <GameListRow
            key={game.id}
            game={game}
            inLibrary={isInLibrary(game.id)}
            entry={getEntryForGame(game.id)}
            onCardClick={() => onCardClick(game)}
            onLibraryAction={onLibraryAction}
          />
        ))}
      </div>
    </div>
  );
}
