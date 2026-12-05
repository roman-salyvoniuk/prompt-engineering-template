import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Library, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { LibraryActionsBar, type LibrarySortBy } from "@/features/games/LibraryActionsBar";
import { LibraryBoardView } from "@/features/games/LibraryBoardView";
import { LibraryGameCard } from "@/features/games/LibraryGameCard";
import { LibraryHeader, type LibraryLayout } from "@/features/games/LibraryHeader";
import { LibraryListRow } from "@/features/games/LibraryListRow";
import { useLibrary } from "@/hooks/useLibrary";
import { useLibraryTransfer } from "@/hooks/useLibraryTransfer";
import { formatPlayStatus } from "@/lib/format";
import {
  openGameDetails,
  openStatusDialog,
  setCurrentView,
  setLibraryFilter,
  setViewMode,
} from "@/store/slices/appSlice";
import type { AppDispatch, RootState } from "@/store/store";
import type { LibraryEntry, PlayStatus } from "@/types";

export function MyLibraryPage() {
  const dispatch = useDispatch<AppDispatch>();
  const libraryFilter = useSelector((state: RootState) => state.app.libraryFilter);
  const viewMode = useSelector((state: RootState) => state.app.viewMode);
  const [layout, setLayout] = useState<LibraryLayout>("board");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<LibrarySortBy>("updated_desc");
  const [pendingRemoveEntry, setPendingRemoveEntry] = useState<LibraryEntry | null>(null);

  const activeStatus =
    libraryFilter === "all" || libraryFilter === "favorites"
      ? undefined
      : (libraryFilter as PlayStatus);
  const library = useLibrary(activeStatus);
  const transfer = useLibraryTransfer();

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = library.entries.filter((entry) => {
      if (libraryFilter === "favorites" && !entry.is_favorite) return false;
      if (!q) return true;
      const title = entry.game?.title.toLowerCase() ?? "";
      const dev = entry.game?.developer.toLowerCase() ?? "";
      const notes = (entry.notes ?? "").toLowerCase();
      return title.includes(q) || dev.includes(q) || notes.includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === "rating_desc") return (b.rating ?? -1) - (a.rating ?? -1);
      if (sortBy === "title_asc") return (a.game?.title ?? "").localeCompare(b.game?.title ?? "");
      return b.updated_at.localeCompare(a.updated_at);
    });
  }, [library.entries, libraryFilter, search, sortBy]);

  const effectiveLayout: LibraryLayout =
    layout === "board" && libraryFilter !== "all" && libraryFilter !== "favorites"
      ? viewMode
      : layout;

  const handleToggleFavorite = async (item: LibraryEntry) => {
    try {
      const nextFav = !item.is_favorite;
      await library.updateEntry(item.id, { is_favorite: nextFav });
      toast.success(
        nextFav
          ? `Favorited ${item.game?.title ?? "game"}`
          : `Removed ${item.game?.title ?? "game"} from favorites`
      );
    } catch {
      toast.error("Could not update favorite status.");
    }
  };

  const handleAdvanceStatus = async (item: LibraryEntry, nextStatus: PlayStatus) => {
    try {
      await library.updateEntry(item.id, { status: nextStatus });
      toast.success(`Moved ${item.game?.title ?? "game"} to ${formatPlayStatus(nextStatus)}`);
    } catch {
      toast.error("Could not move game.");
    }
  };

  const handleSelectLayout = (next: LibraryLayout) => {
    setLayout(next);
    if (next === "grid" || next === "list") dispatch(setViewMode(next));
    if (next === "board" && libraryFilter !== "all" && libraryFilter !== "favorites") {
      dispatch(setLibraryFilter("all"));
    }
  };

  return (
    <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10 py-8 sm:py-10 space-y-6">
      <LibraryHeader
        stats={library.stats}
        libraryFilter={libraryFilter}
        effectiveLayout={effectiveLayout}
        onSelectLayout={handleSelectLayout}
        onSelectFilter={(filter) => dispatch(setLibraryFilter(filter))}
      />

      <LibraryActionsBar
        search={search}
        onSearchChange={setSearch}
        sortBy={sortBy}
        onSortByChange={setSortBy}
        viewMode={viewMode}
        onViewModeChange={(mode) => {
          setLayout(mode);
          dispatch(setViewMode(mode));
        }}
        onExportJson={transfer.handleExportJson}
        onExportCsv={transfer.handleExportCsv}
        isExporting={transfer.isExporting}
        onImportFile={transfer.handleImportFile}
        isImporting={transfer.isImporting}
        feedbackMessage={transfer.feedbackMessage}
        errorMessage={transfer.errorMessage}
      />

      {library.isLoading && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-80 rounded-2xl bg-muted/60 animate-pulse border border-border"
            />
          ))}
        </div>
      )}

      {library.isError && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-8 text-center space-y-3">
          <p className="font-display font-semibold text-base text-destructive">
            Could not load your personal collection
          </p>
          <Button type="button" variant="outline" size="sm" onClick={library.refetchLibrary}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {!library.isLoading && !library.isError && filteredEntries.length === 0 && (
        <div className="rounded-2xl border border-border bg-card p-12 text-center space-y-4 max-w-md mx-auto my-8">
          <Library className="mx-auto h-8 w-8 text-muted-foreground" />
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-semibold text-foreground">
              No games in this view
            </h2>
            <p className="text-sm text-muted-foreground">
              {search.trim()
                ? "No saved games match your current search filter."
                : "Browse the catalog to add games to your personal backlog."}
            </p>
          </div>
          <Button onClick={() => dispatch(setCurrentView("catalog"))}>Browse catalog</Button>
        </div>
      )}

      {!library.isLoading && !library.isError && filteredEntries.length > 0 && (
        <>
          {effectiveLayout === "board" ? (
            <LibraryBoardView
              entries={filteredEntries}
              isMutating={library.isMutating}
              onOpenDetails={(gameId) => dispatch(openGameDetails(gameId))}
              onAdvanceStatus={handleAdvanceStatus}
              onToggleFavorite={handleToggleFavorite}
              onEdit={(item) => dispatch(openStatusDialog(item))}
            />
          ) : effectiveLayout === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filteredEntries.map((entry) => (
                <LibraryGameCard
                  key={entry.id}
                  entry={entry}
                  isMutating={library.isMutating}
                  onOpenDetails={(gameId) => dispatch(openGameDetails(gameId))}
                  onToggleFavorite={handleToggleFavorite}
                  onEdit={(item) => dispatch(openStatusDialog(item))}
                  onRequestRemove={setPendingRemoveEntry}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="hidden md:grid md:grid-cols-[minmax(0,2.2fr)_140px_90px_130px] gap-4 px-4 py-3 border-b border-border bg-muted/50 text-xs font-medium text-muted-foreground">
                <span>Title</span>
                <span>Status</span>
                <span className="text-right">Score</span>
                <span className="text-right">Actions</span>
              </div>
              <div className="divide-y divide-border">
                {filteredEntries.map((entry) => (
                  <LibraryListRow
                    key={entry.id}
                    entry={entry}
                    isMutating={library.isMutating}
                    onOpenDetails={(gameId) => dispatch(openGameDetails(gameId))}
                    onToggleFavorite={handleToggleFavorite}
                    onEdit={(item) => dispatch(openStatusDialog(item))}
                    onRequestRemove={setPendingRemoveEntry}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={pendingRemoveEntry !== null}
        onOpenChange={(open) => !open && setPendingRemoveEntry(null)}
        title="Remove from collection?"
        description={`Remove "${pendingRemoveEntry?.game?.title ?? "this game"}" from your personal collection?`}
        confirmLabel="Remove game"
        isLoading={library.isMutating}
        onConfirm={async () => {
          if (pendingRemoveEntry) {
            const title = pendingRemoveEntry.game?.title ?? "Game";
            await library.removeEntry(pendingRemoveEntry.id);
            toast.success(`Removed ${title} from your collection`);
          }
        }}
      />
    </div>
  );
}
