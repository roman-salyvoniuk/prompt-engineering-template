import {
  ArrowRight,
  BarChart3,
  Compass,
  Library,
  Moon,
  Shuffle,
  Sparkles,
  Sun,
} from "lucide-react";
import type { Game } from "@/types";

interface CommandSearchResultsProps {
  games: Game[];
  total: number;
  trimmedQuery: string;
  debouncedQuery: string;
  isFetching: boolean;
  activeIndex: number;
  showGames: boolean;
  isDark: boolean;
  onActiveIndexChange: (index: number) => void;
  onSelectGame: (gameId: string) => void;
  onAskAntigravity: (prompt: string) => void;
  onNavigateView: (view: "catalog" | "ai_lab" | "library" | "profile") => void;
  onRandomPick: () => void;
  onToggleTheme: () => void;
}

export function CommandSearchResults({
  games,
  total,
  trimmedQuery,
  debouncedQuery,
  isFetching,
  activeIndex,
  showGames,
  isDark,
  onActiveIndexChange,
  onSelectGame,
  onAskAntigravity,
  onNavigateView,
  onRandomPick,
  onToggleTheme,
}: CommandSearchResultsProps) {
  const quickActions = [
    { label: "Open catalog", icon: Compass, run: () => onNavigateView("catalog") },
    { label: "Open AI Lab", icon: Sparkles, run: () => onNavigateView("ai_lab") },
    { label: "Open collection", icon: Library, run: () => onNavigateView("library") },
    { label: "View stats", icon: BarChart3, run: () => onNavigateView("profile") },
    { label: "Pick random game", icon: Shuffle, run: onRandomPick },
    { label: isDark ? "Light mode" : "Dark mode", icon: isDark ? Sun : Moon, run: onToggleTheme },
  ];

  return (
    <>
      {trimmedQuery && (
        <button
          type="button"
          onClick={() => onAskAntigravity(trimmedQuery)}
          className="flex w-full items-center justify-between gap-3 rounded-lg border border-primary/25 bg-primary/8 px-3 py-2 text-left hover:bg-primary/12 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex items-center gap-2 min-w-0 text-xs font-medium text-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary-text shrink-0" />
            <span className="truncate">Ask Antigravity about “{trimmedQuery}”</span>
          </span>
          <kbd className="shrink-0 rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            {debouncedQuery === trimmedQuery && games.length === 0 && !isFetching
              ? "Enter"
              : "Shift+Enter"}
          </kbd>
        </button>
      )}

      {showGames && (
        <div>
          <p className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
            {debouncedQuery
              ? isFetching
                ? "Searching..."
                : `Matching titles (${total})`
              : "Recent releases"}
          </p>

          {games.length === 0 && !isFetching ? (
            <p className="px-2.5 py-3 text-sm text-muted-foreground">
              No titles found for “{debouncedQuery}”. Press Enter to ask Antigravity.
            </p>
          ) : (
            <div className="space-y-0.5">
              {games.map((game, index) => (
                <button
                  key={game.id}
                  type="button"
                  onMouseEnter={() => onActiveIndexChange(index)}
                  onClick={() => onSelectGame(game.id)}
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
                      <p className="truncate text-sm font-medium text-foreground">{game.title}</p>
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
      )}

      <div className="border-t border-border pt-2">
        <p className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">Quick actions</p>
        <div className="grid grid-cols-2 gap-1">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                type="button"
                onClick={action.run}
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{action.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
