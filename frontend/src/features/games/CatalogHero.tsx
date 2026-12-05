import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  LayoutGrid,
  List,
  Shuffle,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatTitleCount } from "@/lib/format";
import type { ViewMode } from "@/store/slices/appSlice";

interface CatalogSectionHeaderProps {
  title: string;
  totalGames: number;
  page: number;
  totalPages: number;
  isLoading: boolean;
  isError: boolean;
  showRandomButton: boolean;
  isRandomLoading: boolean;
  viewMode: ViewMode;
  onSurpriseMe: () => void;
  onViewModeChange: (mode: ViewMode) => void;
}

export function CatalogSectionHeader({
  title,
  totalGames,
  page,
  totalPages,
  isLoading,
  isError,
  showRandomButton,
  isRandomLoading,
  viewMode,
  onSurpriseMe,
  onViewModeChange,
}: CatalogSectionHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
      <div className="space-y-0.5">
        <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-[-0.03em] text-foreground">
          {title}
        </h2>
        {!isLoading && !isError && (
          <p className="font-mono tabular-nums text-xs text-muted-foreground">
            {formatTitleCount(totalGames)} · Page {page} of {totalPages}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2">
        {showRandomButton && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isRandomLoading}
            onClick={onSurpriseMe}
            className="h-9"
          >
            <Shuffle className="h-3.5 w-3.5 text-primary-text" />
            <span className="hidden sm:inline">Random</span>
          </Button>
        )}

        <div
          role="group"
          aria-label="Catalog view mode"
          className="inline-flex h-9 items-center rounded-lg border border-input bg-card p-0.5"
        >
          <button
            type="button"
            aria-label="Editorial view"
            aria-pressed={viewMode === "grid"}
            onClick={() => onViewModeChange("grid")}
            className={`pressable inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              viewMode === "grid"
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Editorial</span>
          </button>
          <button
            type="button"
            aria-label="Compact index view"
            aria-pressed={viewMode === "list"}
            onClick={() => onViewModeChange("list")}
            className={`pressable inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              viewMode === "list"
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Index</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface CatalogActiveChipsProps {
  search: string;
  genre: string;
  platform: string;
  onClearSearch: () => void;
  onClearGenre: () => void;
  onClearPlatform: () => void;
  onClearAll: () => void;
}

export function CatalogActiveChips({
  search,
  genre,
  platform,
  onClearSearch,
  onClearGenre,
  onClearPlatform,
  onClearAll,
}: CatalogActiveChipsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      {search.trim() !== "" && (
        <button
          type="button"
          onClick={onClearSearch}
          className="pressable inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 font-medium text-foreground cursor-pointer"
        >
          Search: “{search.trim()}”
          <X className="h-3 w-3 text-muted-foreground" />
        </button>
      )}
      {genre !== "All" && (
        <button
          type="button"
          onClick={onClearGenre}
          className="pressable inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 font-medium text-foreground cursor-pointer"
        >
          Genre: {genre}
          <X className="h-3 w-3 text-muted-foreground" />
        </button>
      )}
      {platform !== "All" && (
        <button
          type="button"
          onClick={onClearPlatform}
          className="pressable inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 font-medium text-foreground cursor-pointer"
        >
          Platform: {platform}
          <X className="h-3 w-3 text-muted-foreground" />
        </button>
      )}
      <button
        type="button"
        onClick={onClearAll}
        className="text-xs font-medium text-primary-text hover:underline ml-1 cursor-pointer"
      >
        Clear all
      </button>
    </div>
  );
}

interface CatalogPaginationProps {
  page: number;
  totalPages: number;
  rangeStart: number;
  rangeEnd: number;
  totalGames: number;
  isFetching: boolean;
  onPageChange: (nextPage: number) => void;
}

export function CatalogPagination({
  page,
  totalPages,
  rangeStart,
  rangeEnd,
  totalGames,
  isFetching,
  onPageChange,
}: CatalogPaginationProps) {
  return (
    <nav
      aria-label="Catalog pagination"
      className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-border"
    >
      <p className="font-mono tabular-nums text-xs text-muted-foreground">
        Showing{" "}
        <span className="font-medium text-foreground">
          {rangeStart}–{rangeEnd}
        </span>{" "}
        of <span className="font-medium text-foreground">{totalGames.toLocaleString("en-US")}</span>{" "}
        · Page <span className="font-medium text-foreground">{page}</span> of {totalPages}
      </p>

      <div className="flex items-center gap-2">
        {page > 2 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isFetching}
            onClick={() => onPageChange(1)}
            aria-label="First catalog page"
          >
            <ChevronsLeft className="h-4 w-4" />
            First
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page <= 1 || isFetching}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous catalog page"
        >
          <ChevronLeft className="h-4 w-4" />
          Previous
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page >= totalPages || isFetching}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next catalog page"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </nav>
  );
}
