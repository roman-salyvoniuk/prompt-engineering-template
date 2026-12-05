import { Columns3, LayoutGrid, List } from "lucide-react";
import { formatTitleCount } from "@/lib/format";
import type { LibraryFilter } from "@/store/slices/appSlice";
import type { UserStats } from "@/types";

export type LibraryLayout = "board" | "grid" | "list";

interface LibraryHeaderProps {
  stats?: UserStats;
  libraryFilter: LibraryFilter;
  effectiveLayout: LibraryLayout;
  onSelectLayout: (layout: LibraryLayout) => void;
  onSelectFilter: (filter: LibraryFilter) => void;
}

export function LibraryHeader({
  stats,
  libraryFilter,
  effectiveLayout,
  onSelectLayout,
  onSelectFilter,
}: LibraryHeaderProps) {
  const totalCount = stats?.total_games ?? 0;
  const completionRate = stats?.completion_rate ?? 0;

  const statusTabs = [
    { id: "all" as const, label: "All", count: totalCount },
    { id: "playing" as const, label: "Playing", count: stats?.playing_count ?? 0 },
    { id: "want_to_play" as const, label: "Want to play", count: stats?.want_to_play_count ?? 0 },
    { id: "completed" as const, label: "Completed", count: stats?.completed_count ?? 0 },
    { id: "favorites" as const, label: "Favorites", count: stats?.favorites_count ?? 0 },
  ];

  return (
    <header className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <h1 className="hero-enter-lead font-display text-[clamp(1.75rem,3vw,2.5rem)] font-semibold tracking-[-0.04em] leading-[1.12] text-foreground">
            My collection.{" "}
            <span className="text-muted-foreground font-normal">
              {formatTitleCount(totalCount)} tracked, {completionRate.toFixed(0)}% completed.
            </span>
          </h1>
          <p className="hero-enter-support text-[15px] text-muted-foreground leading-relaxed">
            Move titles across your backlog board, score playthroughs, or back up your list.
          </p>
        </div>

        <div
          role="group"
          aria-label="Collection layout"
          className="hero-enter-support inline-flex h-10 items-center rounded-lg border border-input bg-card p-1 self-start md:self-end"
        >
          {[
            { id: "board" as const, label: "Board", icon: Columns3 },
            { id: "grid" as const, label: "Grid", icon: LayoutGrid },
            { id: "list" as const, label: "Index", icon: List },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = effectiveLayout === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectLayout(opt.id)}
                className={`pressable inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  active
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Filter collection by status"
        className="hero-enter-controls no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-border"
      >
        {statusTabs.map((tab) => {
          const active = libraryFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectFilter(tab.id)}
              className={`pressable relative shrink-0 flex items-center gap-2 px-3.5 py-3 text-sm font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span>{tab.label}</span>
              <span className="font-mono tabular-nums text-xs text-muted-foreground">
                {tab.count}
              </span>
              {active && (
                <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" />
              )}
            </button>
          );
        })}
      </div>
    </header>
  );
}
