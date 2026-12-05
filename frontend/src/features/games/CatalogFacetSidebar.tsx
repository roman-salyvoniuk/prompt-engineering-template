import { RotateCcw, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CatalogMobileFilters } from "@/features/games/CatalogMobileFilters";
import { shortPlatformLabel } from "@/lib/format";
import type { CatalogSortBy } from "@/types";

interface CatalogFacetSidebarProps {
  search: string;
  onSearchChange: (value: string) => void;
  genre: string;
  onGenreChange: (value: string) => void;
  platform: string;
  onPlatformChange: (value: string) => void;
  sortBy: CatalogSortBy;
  onSortByChange: (value: CatalogSortBy) => void;
  genres: readonly string[];
  platforms: readonly string[];
  hasActiveFilters: boolean;
  onClearFilters: () => void;
}

const SORT_OPTIONS: { value: CatalogSortBy; label: string }[] = [
  { value: "release_year_desc", label: "Newest first" },
  { value: "release_year_asc", label: "Oldest first" },
  { value: "title", label: "Title A–Z" },
];

export function CatalogFacetSidebar(props: CatalogFacetSidebarProps) {
  const {
    search,
    onSearchChange,
    genre,
    onGenreChange,
    platform,
    onPlatformChange,
    sortBy,
    onSortByChange,
    genres,
    platforms,
    hasActiveFilters,
    onClearFilters,
  } = props;

  return (
    <aside aria-label="Catalog filters" className="space-y-4">
      <CatalogMobileFilters {...props} />

      <div className="hidden lg:block space-y-5 pr-2">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label
              htmlFor="catalog-search-desktop"
              className="text-xs font-medium text-muted-foreground"
            >
              Search index
            </Label>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onClearFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary-text hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="catalog-search-desktop"
              type="search"
              enterKeyHint="search"
              placeholder="Title or studio..."
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-9 pr-8 h-9 text-sm bg-card"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear search query"
                className="pressable absolute right-1.5 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="space-y-1.5 border-t border-border pt-4">
          <p className="text-xs font-medium text-muted-foreground">Sort by</p>
          <div role="group" aria-label="Sort catalog" className="space-y-0.5">
            {SORT_OPTIONS.map((opt) => {
              const active = sortBy === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSortByChange(opt.value)}
                  className={`pressable flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active
                      ? "bg-card font-medium text-foreground border border-border"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60 border border-transparent"
                  }`}
                >
                  <span>{opt.label}</span>
                  {active && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 border-t border-border pt-4">
          <p className="text-xs font-medium text-muted-foreground">Platform</p>
          <div role="group" aria-label="Filter by platform" className="grid grid-cols-2 gap-1.5">
            {platforms.map((p) => {
              const active = platform === p;
              return (
                <button
                  key={p}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onPlatformChange(p)}
                  className={`pressable h-8 rounded-lg border px-2 text-xs font-medium text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-card text-muted-foreground hover:text-foreground hover:border-foreground/25"
                  }`}
                >
                  {shortPlatformLabel(p)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5 border-t border-border pt-4">
          <p className="text-xs font-medium text-muted-foreground">Genre</p>
          <div
            role="group"
            aria-label="Filter by genre"
            className="space-y-0.5 max-h-[380px] overflow-y-auto overscroll-contain pr-1"
          >
            {genres.map((g) => {
              const active = genre === g;
              return (
                <button
                  key={g}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onGenreChange(g)}
                  className={`pressable flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active
                      ? "bg-card font-medium text-foreground border border-border"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60 border border-transparent"
                  }`}
                >
                  <span className="truncate">{g === "All" ? "All genres" : g}</span>
                  {active && <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
