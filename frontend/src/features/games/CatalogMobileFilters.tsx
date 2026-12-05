import { useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import type { CatalogSortBy } from "@/types";

interface CatalogMobileFiltersProps {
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
}

export function CatalogMobileFilters({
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
}: CatalogMobileFiltersProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="lg:hidden space-y-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Label htmlFor="catalog-search-mobile" className="sr-only">
            Search games
          </Label>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="catalog-search-mobile"
            type="search"
            enterKeyHint="search"
            placeholder="Search titles or studios..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-10 pr-9 h-10 bg-card"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="pressable absolute right-1.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <Button
          type="button"
          variant={open || hasActiveFilters ? "secondary" : "outline"}
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className="h-10 px-3.5 shrink-0"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Filters
        </Button>
      </div>

      {open && (
        <div className="rounded-xl border border-border bg-card p-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <SelectField
            id="mobile-genre"
            label="Filter by genre"
            active={genre !== "All"}
            value={genre}
            onChange={(e) => onGenreChange(e.target.value)}
            className="w-full"
          >
            {genres.map((g) => (
              <option key={g} value={g}>
                {g === "All" ? "All genres" : g}
              </option>
            ))}
          </SelectField>
          <SelectField
            id="mobile-platform"
            label="Filter by platform"
            active={platform !== "All"}
            value={platform}
            onChange={(e) => onPlatformChange(e.target.value)}
            className="w-full"
          >
            {platforms.map((p) => (
              <option key={p} value={p}>
                {p === "All" ? "All platforms" : p}
              </option>
            ))}
          </SelectField>
          <SelectField
            id="mobile-sort"
            label="Sort catalog"
            value={sortBy}
            onChange={(e) => onSortByChange(e.target.value as CatalogSortBy)}
            className="w-full"
          >
            <option value="release_year_desc">Newest first</option>
            <option value="release_year_asc">Oldest first</option>
            <option value="title">Title A–Z</option>
          </SelectField>
        </div>
      )}
    </div>
  );
}
