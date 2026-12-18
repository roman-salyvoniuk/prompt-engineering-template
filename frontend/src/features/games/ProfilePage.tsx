import { useDispatch } from "react-redux";
import { ArrowRight, RefreshCw, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GamerDnaSection } from "@/features/ai/GamerDnaSection";
import { ProfileStatCards } from "@/features/games/ProfileStatCards";
import { useAuth } from "@/hooks/useAuth";
import { useLibrary } from "@/hooks/useLibrary";
import { formatTitleCount } from "@/lib/format";
import { setCurrentView, setLibraryFilter, type LibraryFilter } from "@/store/slices/appSlice";
import type { AppDispatch } from "@/store/store";

export function ProfilePage() {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useAuth();
  const { stats, isLoading, isError, refetchLibrary } = useLibrary();

  if (!user) return null;

  const total = stats?.total_games ?? 0;
  const completedCount = stats?.completed_count ?? 0;
  const playingCount = stats?.playing_count ?? 0;
  const wantCount = stats?.want_to_play_count ?? 0;
  const topGenres = stats?.top_genres ?? [];
  const maxGenreCount = topGenres.length > 0 ? Math.max(...topGenres.map((g) => g.count), 1) : 1;

  const ratio = (value: number) => (total > 0 ? value / total : 0);

  const handleOpenFilter = (filter: LibraryFilter) => {
    dispatch(setLibraryFilter(filter));
    dispatch(setCurrentView("library"));
  };

  return (
    <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10 py-8 sm:py-10 space-y-8">
      <header className="pb-6 border-b border-border flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground font-display font-semibold text-2xl">
            {user.username.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 space-y-1">
            <h1 className="hero-enter-lead font-display text-[clamp(1.5rem,2.5vw,2.25rem)] font-semibold tracking-[-0.035em] text-foreground truncate">
              {user.username}
            </h1>
            <p className="hero-enter-support font-mono text-xs text-muted-foreground truncate">
              {user.email}
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          onClick={() => handleOpenFilter("all")}
          className="hero-enter-support self-start sm:self-end"
        >
          Open collection
          <ArrowRight className="h-4 w-4" />
        </Button>
      </header>

      {isError && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-6 text-center space-y-3">
          <p className="font-display font-semibold text-sm text-destructive">
            Could not load collection statistics
          </p>
          <Button type="button" variant="outline" size="sm" onClick={refetchLibrary}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-40 rounded-2xl bg-muted/60 animate-pulse border border-border" />
          <div className="h-40 rounded-2xl bg-muted/60 animate-pulse border border-border" />
        </div>
      )}

      {!isLoading && !isError && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <section className="lg:col-span-8 rounded-2xl border border-border bg-card p-6 flex flex-col justify-between gap-6">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="font-display text-base font-semibold text-foreground">
                    Completion rate
                  </h2>
                  <p className="font-mono tabular-nums text-xs text-muted-foreground">
                    {completedCount} of {formatTitleCount(total)} completed
                  </p>
                </div>
                <span className="font-mono tabular-nums text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
                  {(stats?.completion_rate ?? 0).toFixed(1)}%
                </span>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2" aria-label="Collection status distribution">
                  {[
                    { label: "Completed", count: completedCount, barClass: "bg-emerald-500" },
                    { label: "Playing", count: playingCount, barClass: "bg-sky-500" },
                    { label: "Want to play", count: wantCount, barClass: "bg-amber-500" },
                  ].map((segment) => (
                    <div key={segment.label} className="space-y-1.5">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={`meter-fill h-full w-full rounded-full ${segment.barClass}`}
                          style={{ transform: `scaleX(${ratio(segment.count)})` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{segment.label}</span>
                        <span className="font-mono tabular-nums text-foreground">
                          {segment.count}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="lg:col-span-4 rounded-2xl border border-border bg-card p-6 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-foreground">
                  Average rating
                </h2>
                <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
              </div>

              <div className="flex items-baseline gap-1.5">
                <span className="font-mono tabular-nums text-4xl font-semibold tracking-tight text-foreground">
                  {stats?.average_rating !== null && stats?.average_rating !== undefined
                    ? stats.average_rating.toFixed(1)
                    : "—"}
                </span>
                <span className="font-mono text-sm text-muted-foreground">/ 10</span>
              </div>

              <p className="font-mono tabular-nums text-xs text-muted-foreground">
                Across {formatTitleCount(stats?.rated_count ?? 0, "rated title", "rated titles")}
              </p>
            </section>
          </div>

          <ProfileStatCards
            total={total}
            wantCount={wantCount}
            playingCount={playingCount}
            completedCount={completedCount}
            favoritesCount={stats?.favorites_count ?? 0}
            onSelectFilter={handleOpenFilter}
          />

          <GamerDnaSection totalGames={total} />

          <section className="rounded-2xl border border-border bg-card p-6 space-y-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display font-semibold text-lg tracking-tight text-foreground">
                Top genres
              </h2>
              <span className="text-xs text-muted-foreground">Share of your collection</span>
            </div>

            {topGenres.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Save games to your collection to see your genre breakdown.
              </p>
            ) : (
              <div className="space-y-4">
                {topGenres.map((item, idx) => {
                  const share = total > 0 ? Math.round((item.count / total) * 100) : 0;
                  const scale = item.count / maxGenreCount;
                  return (
                    <div key={item.genre} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-3 font-medium text-foreground">
                          <span className="font-mono tabular-nums text-xs text-primary-text">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <span>{item.genre}</span>
                        </span>
                        <span className="font-mono tabular-nums text-xs text-muted-foreground">
                          {formatTitleCount(item.count, "game", "games")} · {share}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className="meter-fill h-full w-full rounded-full bg-primary"
                          style={{ transform: `scaleX(${scale})` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
