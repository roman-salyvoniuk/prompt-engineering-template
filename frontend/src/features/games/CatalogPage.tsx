import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RefreshCw, SearchX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CatalogEditorialGrid, CatalogIndexTable } from "@/features/games/CatalogEditorialGrid";
import { CatalogFacetSidebar } from "@/features/games/CatalogFacetSidebar";
import {
  CatalogActiveChips,
  CatalogPagination,
  CatalogSectionHeader,
} from "@/features/games/CatalogHero";
import { CatalogSpotlightHero } from "@/features/games/CatalogSpotlightHero";
import { GameQuickDrawer } from "@/features/games/GameQuickDrawer";
import { CATALOG_PAGE_SIZE, useCatalogFilters } from "@/hooks/useCatalogFilters";
import { useLibrary } from "@/hooks/useLibrary";
import { useGetPaginatedGamesQuery, useLazyGetRandomGameQuery } from "@/store/api/gamesApi";
import { openGameDetails, openStatusDialog, setViewMode } from "@/store/slices/appSlice";
import type { AppDispatch, RootState } from "@/store/store";
import type { Game } from "@/types";

export function CatalogPage() {
  const dispatch = useDispatch<AppDispatch>();
  const viewMode = useSelector((state: RootState) => state.app.viewMode);
  const filters = useCatalogFilters();
  const [drawerGame, setDrawerGame] = useState<Game | null>(null);

  const { data, isLoading, isFetching, isError, refetch } = useGetPaginatedGamesQuery(
    filters.queryParams
  );
  const [fetchRandomGame, { isFetching: isRandomLoading }] = useLazyGetRandomGameQuery();
  const { isInLibrary, getEntryForGame, addToLibrary } = useLibrary();

  const games = data?.items ?? [];
  const totalGames = data?.total ?? 0;
  const totalPages = Math.max(1, data?.total_pages ?? 1);
  const rangeStart = totalGames === 0 ? 0 : (filters.page - 1) * CATALOG_PAGE_SIZE + 1;
  const rangeEnd = Math.min(filters.page * CATALOG_PAGE_SIZE, totalGames);
  const showSpotlight = !filters.hasActiveFilters && filters.page === 1 && games.length > 0;
  const browseGames = showSpotlight ? games.slice(4) : games;

  const handleOpenDetails = (gameId: string) => {
    dispatch(openGameDetails(gameId));
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const handleLibraryAction = async (e: React.MouseEvent, game: Game) => {
    e.stopPropagation();
    const entry = getEntryForGame(game.id);
    if (entry) {
      dispatch(openStatusDialog(entry));
      return;
    }
    try {
      const created = await addToLibrary(game.id);
      if (created) toast.success(`Added ${game.title} to your collection`);
    } catch {
      toast.error(`Could not add ${game.title}. Try again.`);
    }
  };

  const handleSurpriseMe = async () => {
    try {
      const randomGame = await fetchRandomGame({
        genre: filters.genre !== "All" ? filters.genre : undefined,
        platform: filters.platform !== "All" ? filters.platform : undefined,
      }).unwrap();
      handleOpenDetails(randomGame.id);
    } catch {
      toast.error("No titles matched the active filters.");
    }
  };

  const handlePageChange = (nextPage: number) => {
    filters.setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const activeScopeTitle = filters.search.trim()
    ? `Results for “${filters.search.trim()}”`
    : filters.genre !== "All" || filters.platform !== "All"
      ? [
          filters.genre !== "All" ? filters.genre : null,
          filters.platform !== "All" ? filters.platform : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : "Browse releases";

  return (
    <div>
      {showSpotlight && (
        <CatalogSpotlightHero
          featuredGames={games}
          totalGames={totalGames}
          isInLibrary={isInLibrary}
          getEntryForGame={getEntryForGame}
          onInspectGame={setDrawerGame}
          onOpenDetails={handleOpenDetails}
          onLibraryAction={handleLibraryAction}
          onSurpriseMe={handleSurpriseMe}
          isRandomLoading={isRandomLoading}
        />
      )}

      <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10 py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-[232px_minmax(0,1fr)] gap-8 xl:gap-10 items-start">
          <div className="lg:sticky lg:top-24">
            <CatalogFacetSidebar
              search={filters.search}
              onSearchChange={filters.setSearch}
              genre={filters.genre}
              onGenreChange={filters.setGenre}
              platform={filters.platform}
              onPlatformChange={filters.setPlatform}
              sortBy={filters.sortBy}
              onSortByChange={filters.setSortBy}
              genres={filters.genres}
              platforms={filters.platforms}
              hasActiveFilters={filters.hasActiveFilters}
              onClearFilters={filters.clearFilters}
            />
          </div>

          <div className="min-w-0 space-y-6">
            <CatalogSectionHeader
              title={activeScopeTitle}
              totalGames={totalGames}
              page={filters.page}
              totalPages={totalPages}
              isLoading={isLoading}
              isError={isError}
              showRandomButton={!showSpotlight}
              isRandomLoading={isRandomLoading}
              viewMode={viewMode}
              onSurpriseMe={handleSurpriseMe}
              onViewModeChange={(mode) => dispatch(setViewMode(mode))}
            />

            {filters.hasActiveFilters && (
              <CatalogActiveChips
                search={filters.search}
                genre={filters.genre}
                platform={filters.platform}
                onClearSearch={() => filters.setSearch("")}
                onClearGenre={() => filters.setGenre("All")}
                onClearPlatform={() => filters.setPlatform("All")}
                onClearAll={filters.clearFilters}
              />
            )}

            {isLoading && (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div
                    key={i}
                    className="h-[290px] rounded-xl bg-muted/60 animate-pulse border border-border"
                  />
                ))}
              </div>
            )}

            {isError && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-8 text-center space-y-3">
                <p className="font-display font-semibold text-base text-destructive">
                  Could not load the game catalog
                </p>
                <p className="text-sm text-muted-foreground">
                  Check that the backend API is running on port 8001, then try again.
                </p>
                <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry
                </Button>
              </div>
            )}

            {!isLoading && !isError && games.length === 0 && (
              <div className="rounded-2xl border border-border bg-card p-12 text-center space-y-4 max-w-md mx-auto my-8">
                <SearchX className="mx-auto h-8 w-8 text-muted-foreground" />
                <div className="space-y-1.5">
                  <h3 className="font-display text-lg font-semibold text-foreground">
                    No matching games
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Adjust your search terms or clear active genre and platform filters.
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={filters.clearFilters}>
                  Reset filters
                </Button>
              </div>
            )}

            {!isLoading && !isError && browseGames.length > 0 && (
              <>
                {viewMode === "grid" ? (
                  <CatalogEditorialGrid
                    games={browseGames}
                    showLeadPair={filters.page === 1 && browseGames.length >= 2}
                    isFetching={isFetching}
                    isInLibrary={isInLibrary}
                    getEntryForGame={getEntryForGame}
                    onCardClick={setDrawerGame}
                    onLibraryAction={handleLibraryAction}
                  />
                ) : (
                  <CatalogIndexTable
                    games={browseGames}
                    isFetching={isFetching}
                    isInLibrary={isInLibrary}
                    getEntryForGame={getEntryForGame}
                    onCardClick={setDrawerGame}
                    onLibraryAction={handleLibraryAction}
                  />
                )}

                <CatalogPagination
                  page={filters.page}
                  totalPages={totalPages}
                  rangeStart={rangeStart}
                  rangeEnd={rangeEnd}
                  totalGames={totalGames}
                  isFetching={isFetching}
                  onPageChange={handlePageChange}
                />
              </>
            )}
          </div>
        </div>
      </div>

      <GameQuickDrawer
        game={drawerGame}
        onClose={() => setDrawerGame(null)}
        onOpenFullPage={handleOpenDetails}
      />
    </div>
  );
}
