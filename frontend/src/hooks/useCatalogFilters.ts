import { useDispatch, useSelector } from "react-redux";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import {
  resetCatalogFilters,
  setCatalogGenre,
  setCatalogPage,
  setCatalogPlatform,
  setCatalogSearch,
  setCatalogSortBy,
} from "@/store/slices/appSlice";
import type { AppDispatch, RootState } from "@/store/store";
import type { CatalogSortBy, GameFilterParams } from "@/types";

export const AVAILABLE_GENRES = [
  "All",
  "RPG",
  "Action",
  "Adventure",
  "Shooter",
  "MMORPG",
  "Strategy",
  "Battle Royale",
  "MOBA",
  "Fighting",
  "Card Game",
  "Sports",
  "Racing",
  "Roguelike",
  "Metroidvania",
  "Indie",
  "Simulation",
] as const;

export const AVAILABLE_PLATFORMS = [
  "All",
  "PC",
  "PlayStation",
  "Xbox",
  "Nintendo Switch",
  "Web Browser",
] as const;

export const CATALOG_PAGE_SIZE = 24;

export function useCatalogFilters() {
  const dispatch = useDispatch<AppDispatch>();
  const { search, genre, platform, sortBy, page } = useSelector(
    (state: RootState) => state.app.catalogFilters
  );

  const debouncedSearch = useDebouncedValue(search, 250);

  const setSearch = (value: string) => {
    dispatch(setCatalogSearch(value));
  };

  const setGenre = (value: string) => {
    dispatch(setCatalogGenre(value));
  };

  const setPlatform = (value: string) => {
    dispatch(setCatalogPlatform(value));
  };

  const setSortBy = (value: CatalogSortBy) => {
    dispatch(setCatalogSortBy(value));
  };

  const setPage = (nextPage: number) => {
    dispatch(setCatalogPage(nextPage));
  };

  const clearFilters = () => {
    dispatch(resetCatalogFilters());
  };

  const queryParams: GameFilterParams = {
    search: debouncedSearch.trim() || undefined,
    genre: genre !== "All" ? genre : undefined,
    platform: platform !== "All" ? platform : undefined,
    sort_by: sortBy,
    page,
    page_size: CATALOG_PAGE_SIZE,
  };

  const hasActiveFilters =
    search.trim() !== "" || genre !== "All" || platform !== "All" || sortBy !== "release_year_desc";

  return {
    search,
    setSearch,
    genre,
    setGenre,
    platform,
    setPlatform,
    sortBy,
    setSortBy,
    page,
    setPage,
    clearFilters,
    hasActiveFilters,
    queryParams,
    genres: AVAILABLE_GENRES,
    platforms: AVAILABLE_PLATFORMS,
  };
}
