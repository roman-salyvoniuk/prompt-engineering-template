import { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Search, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { CommandSearchResults } from "@/components/CommandSearchResults";
import { CommandCopilotPanel } from "@/features/ai/CommandCopilotPanel";
import { useCommandCopilot } from "@/features/ai/useCommandCopilot";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useTheme } from "@/hooks/useTheme";
import { useGetPaginatedGamesQuery, useLazyGetRandomGameQuery } from "@/store/api/gamesApi";
import { openGameDetails, setCurrentView } from "@/store/slices/appSlice";
import type { AppDispatch } from "@/store/store";

interface CommandSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandSearchDialog({ open, onOpenChange }: CommandSearchDialogProps) {
  const dispatch = useDispatch<AppDispatch>();
  const { isDark, toggleTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [copilotMode, setCopilotMode] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const trimmedQuery = query.trim();
  const debouncedQuery = useDebouncedValue(trimmedQuery, 160);

  const { data, isFetching } = useGetPaginatedGamesQuery(
    { search: debouncedQuery || undefined, page: 1, page_size: 7, sort_by: "release_year_desc" },
    { skip: !open }
  );
  const [fetchRandomGame] = useLazyGetRandomGameQuery();
  const games = data?.items ?? [];

  const closeAndReset = () => {
    onOpenChange(false);
    setQuery("");
    setActiveIndex(0);
    setCopilotMode(false);
  };

  const copilot = useCommandCopilot({ open, onCloseDialog: closeAndReset });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const selectGame = (gameId: string) => {
    dispatch(openGameDetails(gameId));
    window.scrollTo({ top: 0, behavior: "instant" });
    closeAndReset();
  };

  const triggerCopilot = (promptText: string) => {
    const cleaned = promptText.trim();
    if (!cleaned) return;
    setCopilotMode(true);
    setQuery("");
    setActiveIndex(0);
    void copilot.submitPrompt(cleaned);
  };

  const handleCopilotPillClick = () => {
    if (trimmedQuery) {
      triggerCopilot(trimmedQuery);
    } else {
      setCopilotMode((prev) => !prev);
      inputRef.current?.focus();
    }
  };

  const handleRandomPick = async () => {
    closeAndReset();
    try {
      const randomGame = await fetchRandomGame({}).unwrap();
      dispatch(openGameDetails(randomGame.id));
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch {
      toast.error("Could not load a random title.");
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const shouldAskAi =
      e.key === "Enter" &&
      trimmedQuery.length > 0 &&
      (e.shiftKey ||
        copilotMode ||
        (debouncedQuery === trimmedQuery && games.length === 0 && !isFetching));
    if (shouldAskAi) {
      e.preventDefault();
      triggerCopilot(trimmedQuery);
      return;
    }
    if (games.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % games.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + games.length) % games.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = games[activeIndex] ?? games[0];
      if (target) selectGame(target.id);
    }
  };

  const showCopilotPanel =
    copilotMode ||
    copilot.isLoading ||
    Boolean(!trimmedQuery && (copilot.lastResponse || copilot.errorMessage));

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : closeAndReset())}
    >
      <DialogPrimitive.Portal>
        {/* Zero animation by design: 100+/day keyboard command palette (Raycast rule) */}
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/65" />
        <DialogPrimitive.Content
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            inputRef.current?.focus();
          }}
          className="fixed left-1/2 top-[12vh] z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl"
        >
          <DialogPrimitive.Title className="sr-only">
            Quick search and Antigravity Copilot
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Search 2,279 games, jump to views, or ask Antigravity Copilot.
          </DialogPrimitive.Description>

          <div className="flex items-center gap-2.5 border-b border-border px-4 h-13">
            {copilotMode ? (
              <Sparkles className="h-4 w-4 text-primary-text shrink-0" />
            ) : (
              <Search className="h-4 w-4 text-muted-foreground shrink-0" />
            )}
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleInputKeyDown}
              placeholder={
                copilotMode
                  ? "Ask Antigravity anything or give a site command..."
                  : "Jump to a game, command, or Shift+Enter for Antigravity..."
              }
              aria-label="Search games or ask Antigravity"
              className="flex-1 min-w-0 bg-transparent text-base md:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setActiveIndex(0);
                }}
                aria-label="Clear query"
                className="p-1 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              aria-pressed={copilotMode}
              onClick={handleCopilotPillClick}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-medium shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                copilotMode || trimmedQuery
                  ? "border-primary/40 bg-primary/10 text-primary-text"
                  : "border-border bg-secondary text-secondary-foreground hover:text-foreground"
              }`}
            >
              <Sparkles className="h-3 w-3 shrink-0" />
              <span className="hidden sm:inline">Ask Antigravity</span>
              <span className="sm:hidden">AI</span>
            </button>
            <kbd className="hidden sm:inline-flex items-center rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              ESC
            </kbd>
          </div>

          <div className="max-h-[64vh] overflow-y-auto overscroll-contain p-2 space-y-3">
            {showCopilotPanel && (
              <CommandCopilotPanel
                copilot={copilot}
                onSelectGame={selectGame}
                onRunStarter={triggerCopilot}
                onClear={() => {
                  copilot.clearSession();
                  setCopilotMode(false);
                }}
              />
            )}

            <CommandSearchResults
              games={games}
              total={data?.total ?? 0}
              trimmedQuery={trimmedQuery}
              debouncedQuery={debouncedQuery}
              isFetching={isFetching}
              activeIndex={activeIndex}
              showGames={!copilotMode || Boolean(trimmedQuery)}
              isDark={isDark}
              onActiveIndexChange={setActiveIndex}
              onSelectGame={selectGame}
              onAskAntigravity={triggerCopilot}
              onNavigateView={(view) => {
                dispatch(setCurrentView(view));
                window.scrollTo({ top: 0, behavior: "instant" });
                closeAndReset();
              }}
              onRandomPick={() => void handleRandomPick()}
              onToggleTheme={() => {
                toggleTheme();
                closeAndReset();
              }}
            />
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
