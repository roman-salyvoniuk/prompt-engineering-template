import { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  ArrowRight,
  BarChart3,
  Compass,
  Library,
  Moon,
  Search,
  Shuffle,
  Sun,
  X,
} from "lucide-react";
import { toast } from "sonner";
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
  const inputRef = useRef<HTMLInputElement | null>(null);
  const debouncedQuery = useDebouncedValue(query.trim(), 160);

  const { data, isFetching } = useGetPaginatedGamesQuery(
    { search: debouncedQuery || undefined, page: 1, page_size: 7, sort_by: "release_year_desc" },
    { skip: !open }
  );
  const [fetchRandomGame] = useLazyGetRandomGameQuery();
  const games = data?.items ?? [];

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

  const closeAndReset = () => {
    onOpenChange(false);
    setQuery("");
    setActiveIndex(0);
  };

  const selectGame = (gameId: string) => {
    dispatch(openGameDetails(gameId));
    window.scrollTo({ top: 0, behavior: "instant" });
    closeAndReset();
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

  const quickActions = [
    { label: "Open catalog", icon: Compass, run: () => dispatch(setCurrentView("catalog")) },
    { label: "Open collection", icon: Library, run: () => dispatch(setCurrentView("library")) },
    { label: "View stats", icon: BarChart3, run: () => dispatch(setCurrentView("profile")) },
    { label: "Pick random game", icon: Shuffle, run: handleRandomPick },
    { label: isDark ? "Light mode" : "Dark mode", icon: isDark ? Sun : Moon, run: toggleTheme },
  ];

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
          className="fixed left-1/2 top-[14vh] z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl"
        >
          <DialogPrimitive.Title className="sr-only">
            Quick search and commands
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Search 2,279 games or jump to another section.
          </DialogPrimitive.Description>

          <div className="flex items-center gap-3 border-b border-border px-4 h-13">
            <Search className="h-4 w-4 text-muted-foreground shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleInputKeyDown}
              placeholder="Jump to a game, developer, or view..."
              aria-label="Search games or commands"
              className="flex-1 bg-transparent text-base md:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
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
            <kbd className="hidden sm:inline-flex items-center rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              ESC
            </kbd>
          </div>

          <div className="max-h-[60vh] overflow-y-auto overscroll-contain p-2 space-y-3">
            <div>
              <p className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
                {debouncedQuery
                  ? isFetching
                    ? "Searching..."
                    : `Matching titles (${data?.total ?? 0})`
                  : "Recent releases"}
              </p>

              {games.length === 0 && !isFetching ? (
                <p className="px-2.5 py-4 text-sm text-muted-foreground">
                  No titles found for “{debouncedQuery}”.
                </p>
              ) : (
                <div className="space-y-0.5">
                  {games.map((game, index) => (
                    <button
                      key={game.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => selectGame(game.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left cursor-pointer ${
                        index === activeIndex ? "bg-accent text-foreground" : "text-foreground/90"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={game.cover_image || "/fallback-cover.svg"}
                          alt=""
                          className="h-9 w-14 rounded-md object-cover bg-muted shrink-0 cover-frame"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {game.title}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {game.developer} · {game.genres.slice(0, 2).join(", ")}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono tabular-nums text-xs text-muted-foreground">
                          {game.release_year}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-border pt-2">
              <p className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
                Quick actions
              </p>
              <div className="grid grid-cols-2 gap-1">
                {quickActions.map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.label}
                      type="button"
                      onClick={() => {
                        action.run();
                        if (action.label !== "Pick random game") closeAndReset();
                      }}
                      className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{action.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
