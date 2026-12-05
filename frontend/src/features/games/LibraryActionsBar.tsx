import { useRef, useState } from "react";
import { Download, LayoutGrid, List, Search, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import type { ViewMode } from "@/store/slices/appSlice";
import type { LibraryImportMergeStrategy } from "@/types";

export type LibrarySortBy = "updated_desc" | "rating_desc" | "title_asc";

interface LibraryActionsBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  sortBy: LibrarySortBy;
  onSortByChange: (value: LibrarySortBy) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  isExporting: boolean;
  onImportFile: (file: File, mergeStrategy: LibraryImportMergeStrategy) => Promise<void>;
  isImporting: boolean;
  feedbackMessage: string | null;
  errorMessage: string | null;
}

export function LibraryActionsBar({
  search,
  onSearchChange,
  sortBy,
  onSortByChange,
  viewMode,
  onViewModeChange,
  onExportJson,
  onExportCsv,
  isExporting,
  onImportFile,
  isImporting,
  feedbackMessage,
  errorMessage,
}: LibraryActionsBarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mergeStrategy, setMergeStrategy] = useState<LibraryImportMergeStrategy>("skip_existing");

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onImportFile(file, mergeStrategy);
    e.target.value = "";
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col xl:flex-row gap-2.5 items-stretch xl:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
          <div className="relative flex-1">
            <Label htmlFor="library-search" className="sr-only">
              Search your collection
            </Label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="library-search"
              type="search"
              enterKeyHint="search"
              placeholder="Filter by title, developer, or notes..."
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-10 pr-9 h-10 bg-card"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear collection search"
                className="pressable absolute right-1.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <SelectField
            id="library-sort"
            label="Sort collection"
            value={sortBy}
            onChange={(e) => onSortByChange(e.target.value as LibrarySortBy)}
          >
            <option value="updated_desc">Recently updated</option>
            <option value="rating_desc">Highest rated</option>
            <option value="title_asc">Title A–Z</option>
          </SelectField>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex h-10 items-center gap-1 rounded-lg border border-input bg-card px-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isExporting}
              onClick={onExportJson}
              className="h-8 px-2.5 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              JSON
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isExporting}
              onClick={onExportCsv}
              className="h-8 px-2.5 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
          </div>

          <SelectField
            id="import-strategy"
            label="Import merge strategy"
            value={mergeStrategy}
            onChange={(e) => setMergeStrategy(e.target.value as LibraryImportMergeStrategy)}
            className="text-muted-foreground"
          >
            <option value="skip_existing">Skip existing</option>
            <option value="overwrite">Overwrite existing</option>
          </SelectField>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleFileChange}
          />
          <Button
            type="button"
            variant="outline"
            disabled={isImporting}
            onClick={() => fileInputRef.current?.click()}
            className="h-10 px-3.5 text-sm"
          >
            <Upload className="h-4 w-4" />
            {isImporting ? "Importing..." : "Import"}
          </Button>

          <div
            role="group"
            aria-label="Collection view mode"
            className="inline-flex h-10 items-center rounded-lg border border-input bg-card p-1 ml-auto xl:ml-0"
          >
            <button
              type="button"
              aria-label="Grid view"
              aria-pressed={viewMode === "grid"}
              onClick={() => onViewModeChange("grid")}
              className={`pressable inline-flex h-8 w-8 items-center justify-center rounded-md transition-[background-color,color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                viewMode === "grid"
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Compact index view"
              aria-pressed={viewMode === "list"}
              onClick={() => onViewModeChange("list")}
              className={`pressable inline-flex h-8 w-8 items-center justify-center rounded-md transition-[background-color,color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                viewMode === "list"
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {feedbackMessage && (
        <div
          role="status"
          className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
        >
          {feedbackMessage}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs font-medium text-destructive"
        >
          {errorMessage}
        </div>
      )}
    </div>
  );
}
