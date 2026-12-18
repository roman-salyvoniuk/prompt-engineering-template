import { ArrowLeft, Check, ChevronRight, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPlayStatus } from "@/lib/format";
import type { Game, LibraryEntry } from "@/types";

interface GameHeroBannerProps {
  game: Game;
  inLibrary: boolean;
  entry?: LibraryEntry;
  isAuthenticated: boolean;
  isMutating: boolean;
  onBack: () => void;
  onLoginClick: () => void;
  onAddToLibrary: (gameId: string) => void;
}

export function GameHeroBanner({
  game,
  inLibrary,
  entry,
  isAuthenticated,
  isMutating,
  onBack,
  onLoginClick,
  onAddToLibrary,
}: GameHeroBannerProps) {
  return (
    <section className="relative w-full overflow-hidden border-b border-border bg-[#0a0a0a] text-[#efefef]">
      <div className="pointer-events-none absolute inset-0">
        <img
          src={game.hero_image || game.cover_image || "/fallback-cover.svg"}
          alt=""
          className="h-full w-full object-cover opacity-35 blur-[2px] scale-105"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = "/fallback-cover.svg";
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0a] via-[#0a0a0a]/90 to-[#0a0a0a]/65" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-transparent to-[#0a0a0a]/55" />
      </div>

      <div className="relative z-10 w-full max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10 py-8 sm:py-12 space-y-8">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-sm text-[#a3a3a3] min-w-0"
        >
          <button
            type="button"
            onClick={onBack}
            className="pressable inline-flex items-center gap-1.5 rounded-lg px-2 py-1 -ml-2 text-sm font-medium text-[#d4d4d4] hover:text-white hover:bg-white/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="h-4 w-4" />
            Catalog
          </button>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#737373]" />
          <span className="truncate">{game.genres[0] ?? "Games"}</span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#737373]" />
          <span className="truncate font-medium text-white">{game.title}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7 space-y-5 order-2 lg:order-1">
            <div className="hero-enter-support flex flex-wrap items-center gap-2">
              {game.genres.map((g) => (
                <span
                  key={g}
                  className="rounded-md border border-white/15 bg-white/8 px-2.5 py-0.5 text-xs font-medium text-[#e5e5e5]"
                >
                  {g}
                </span>
              ))}
              {inLibrary && entry && (
                <Badge variant={entry.status}>
                  <Check className="mr-1 h-3 w-3" />
                  {formatPlayStatus(entry.status)}
                </Badge>
              )}
            </div>

            <div className="space-y-2.5">
              <h1 className="hero-enter-lead font-display text-[clamp(2rem,4vw,3.35rem)] font-semibold tracking-[-0.04em] leading-[1.06] text-white">
                {game.title}
              </h1>

              <p className="hero-enter-support flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#a3a3a3]">
                <span className="font-medium text-white">{game.developer}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{game.release_year}</span>
                <span aria-hidden="true">·</span>
                <span>{game.platforms.join(", ")}</span>
              </p>
            </div>

            <div className="hero-enter-controls pt-1 flex flex-wrap items-center gap-3">
              {!isAuthenticated ? (
                <Button size="lg" onClick={onLoginClick}>
                  Sign in to track game
                </Button>
              ) : !inLibrary ? (
                <Button size="lg" onClick={() => onAddToLibrary(game.id)} disabled={isMutating}>
                  <Plus className="h-4 w-4" />
                  Add to collection
                </Button>
              ) : (
                <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3.5 py-2 text-sm font-medium text-emerald-300">
                  <Check className="h-4 w-4" />
                  In your collection
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 order-1 lg:order-2">
            <div className="hero-enter-lead aspect-[16/9] w-full overflow-hidden rounded-2xl border border-white/15 bg-[#141414] shadow-2xl">
              <img
                src={game.cover_image || "/fallback-cover.svg"}
                alt={game.title}
                className="h-full w-full object-cover"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = "/fallback-cover.svg";
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
