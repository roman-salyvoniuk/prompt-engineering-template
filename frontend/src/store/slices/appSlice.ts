import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { AppView, CatalogSortBy, LibraryEntry, PlayStatus } from "@/types";

export type { AppView };
export type LibraryFilter = "all" | "favorites" | PlayStatus;
export type ViewMode = "grid" | "list";

export interface CatalogFiltersState {
  search: string;
  genre: string;
  platform: string;
  sortBy: CatalogSortBy;
  page: number;
}

export interface CatalogFilterPatch {
  search?: string | null;
  genre?: string | null;
  platform?: string | null;
  sortBy?: CatalogSortBy | null;
  page?: number;
}

const VIEW_MODE_KEY = "gamelibrary_view_mode";

const DEFAULT_CATALOG_FILTERS: CatalogFiltersState = {
  search: "",
  genre: "All",
  platform: "All",
  sortBy: "release_year_desc",
  page: 1,
};

function loadInitialViewMode(): ViewMode {
  try {
    return localStorage.getItem(VIEW_MODE_KEY) === "list" ? "list" : "grid";
  } catch {
    return "grid";
  }
}

interface AppState {
  currentView: AppView;
  selectedGameId: string | null;
  libraryFilter: LibraryFilter;
  viewMode: ViewMode;
  isStatusDialogOpen: boolean;
  statusDialogEntry: LibraryEntry | null;
  catalogFilters: CatalogFiltersState;
  aiLabPrefillPrompt: string | null;
}

const initialState: AppState = {
  currentView: "catalog",
  selectedGameId: null,
  libraryFilter: "all",
  viewMode: loadInitialViewMode(),
  isStatusDialogOpen: false,
  statusDialogEntry: null,
  catalogFilters: { ...DEFAULT_CATALOG_FILTERS },
  aiLabPrefillPrompt: null,
};

export const appSlice = createSlice({
  name: "app",
  initialState,
  reducers: {
    setCurrentView(state, action: PayloadAction<AppView>) {
      state.currentView = action.payload;
      if (action.payload !== "details") {
        state.selectedGameId = null;
      }
    },
    openGameDetails(state, action: PayloadAction<string>) {
      state.selectedGameId = action.payload;
      state.currentView = "details";
    },
    setLibraryFilter(state, action: PayloadAction<LibraryFilter>) {
      state.libraryFilter = action.payload;
    },
    setViewMode(state, action: PayloadAction<ViewMode>) {
      state.viewMode = action.payload;
      try {
        localStorage.setItem(VIEW_MODE_KEY, action.payload);
      } catch {
        // Ignore storage restrictions
      }
    },
    openStatusDialog(state, action: PayloadAction<LibraryEntry>) {
      state.isStatusDialogOpen = true;
      state.statusDialogEntry = action.payload;
    },
    closeStatusDialog(state) {
      state.isStatusDialogOpen = false;
      state.statusDialogEntry = null;
    },
    setCatalogSearch(state, action: PayloadAction<string>) {
      state.catalogFilters.search = action.payload;
      state.catalogFilters.page = 1;
    },
    setCatalogGenre(state, action: PayloadAction<string>) {
      state.catalogFilters.genre = action.payload;
      state.catalogFilters.page = 1;
    },
    setCatalogPlatform(state, action: PayloadAction<string>) {
      state.catalogFilters.platform = action.payload;
      state.catalogFilters.page = 1;
    },
    setCatalogSortBy(state, action: PayloadAction<CatalogSortBy>) {
      state.catalogFilters.sortBy = action.payload;
      state.catalogFilters.page = 1;
    },
    setCatalogPage(state, action: PayloadAction<number>) {
      state.catalogFilters.page = Math.max(1, action.payload);
    },
    applyCatalogFilters(state, action: PayloadAction<CatalogFilterPatch>) {
      const { search, genre, platform, sortBy, page } = action.payload;
      let shouldResetPage = false;

      if (search !== undefined) {
        state.catalogFilters.search = search ? search.trim() : "";
        shouldResetPage = true;
      }
      if (genre !== undefined) {
        state.catalogFilters.genre = genre || "All";
        shouldResetPage = true;
      }
      if (platform !== undefined) {
        state.catalogFilters.platform = platform || "All";
        shouldResetPage = true;
      }
      if (sortBy !== undefined) {
        state.catalogFilters.sortBy = sortBy ?? "release_year_desc";
        shouldResetPage = true;
      }

      if (page !== undefined) {
        state.catalogFilters.page = Math.max(1, page);
      } else if (shouldResetPage) {
        state.catalogFilters.page = 1;
      }
    },
    resetCatalogFilters(state) {
      state.catalogFilters = { ...DEFAULT_CATALOG_FILTERS };
    },
    setAiLabPrefillPrompt(state, action: PayloadAction<string | null>) {
      state.aiLabPrefillPrompt = action.payload;
    },
    openAiLabWithPrompt(state, action: PayloadAction<string>) {
      state.aiLabPrefillPrompt = action.payload;
      state.currentView = "ai_lab";
      state.selectedGameId = null;
    },
    clearAiLabPrefillPrompt(state) {
      state.aiLabPrefillPrompt = null;
    },
  },
});

export const {
  setCurrentView,
  openGameDetails,
  setLibraryFilter,
  setViewMode,
  openStatusDialog,
  closeStatusDialog,
  setCatalogSearch,
  setCatalogGenre,
  setCatalogPlatform,
  setCatalogSortBy,
  setCatalogPage,
  applyCatalogFilters,
  resetCatalogFilters,
  setAiLabPrefillPrompt,
  openAiLabWithPrompt,
  clearAiLabPrefillPrompt,
} = appSlice.actions;

export default appSlice.reducer;
