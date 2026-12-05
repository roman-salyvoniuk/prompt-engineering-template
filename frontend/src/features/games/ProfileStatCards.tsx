import type { LibraryFilter } from "@/store/slices/appSlice";

interface ProfileStatCardsProps {
  total: number;
  wantCount: number;
  playingCount: number;
  completedCount: number;
  favoritesCount: number;
  onSelectFilter: (filter: LibraryFilter) => void;
}

export function ProfileStatCards({
  total,
  wantCount,
  playingCount,
  completedCount,
  favoritesCount,
  onSelectFilter,
}: ProfileStatCardsProps) {
  const statCards = [
    {
      filter: "all" as const,
      label: "Total saved",
      value: total,
      dotClass: "bg-foreground",
    },
    {
      filter: "playing" as const,
      label: "Playing",
      value: playingCount,
      dotClass: "bg-sky-500",
    },
    {
      filter: "want_to_play" as const,
      label: "Want to play",
      value: wantCount,
      dotClass: "bg-amber-500",
    },
    {
      filter: "completed" as const,
      label: "Completed",
      value: completedCount,
      dotClass: "bg-emerald-500",
    },
    {
      filter: "favorites" as const,
      label: "Favorites",
      value: favoritesCount,
      dotClass: "bg-primary",
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {statCards.map((card, index) => (
        <button
          key={card.label}
          type="button"
          onClick={() => onSelectFilter(card.filter)}
          className={`pressable group rounded-xl border border-border bg-card p-5 text-left transition-[border-color,background-color,transform] duration-150 hover:border-foreground/25 hover:bg-muted/40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            index === statCards.length - 1 ? "col-span-2 sm:col-span-1" : ""
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="font-medium group-hover:text-foreground transition-colors">
              {card.label}
            </span>
            <span aria-hidden="true" className={`h-2 w-2 rounded-full shrink-0 ${card.dotClass}`} />
          </div>
          <div className="mt-3 font-mono tabular-nums text-3xl font-semibold tracking-tight text-foreground">
            {card.value}
          </div>
        </button>
      ))}
    </div>
  );
}
