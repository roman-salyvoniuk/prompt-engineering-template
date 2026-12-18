import { useState } from "react";
import { ArrowUpRight, Check, Plus, Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatTitleCount } from "@/lib/format";
import type { Game, LibraryEntry } from "@/types";

interface CatalogSpotlightHeroProps {
  featuredGames: Game[];
  totalGames: number;
  isInLibrary: (gameId: string) => boolean;
  getEntryForGame: (gameId: string) => LibraryEntry | undefined;
  onInspectGame: (game: Game) => void;
  onOpenDetails: (gameId: string) => void;
  onLibraryAction: (e: React.MouseEvent, game: Game) => void;
  onSurpriseMe: () => void;
  isRandomLoading: boolean;
}

export function CatalogSpotlightHero({
  featuredGames,
  totalGames,
  isInLibrary,
  onInspectGame,
  onOpenDetails,
  onLibraryAction,
  onSurpriseMe,
  isRandomLoading,
}: CatalogSpotlightHeroProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const spotlightList = featuredGames.slice(0, 4);
  const safeIndex = selectedIndex < spotlightList.length ? selectedIndex : 0;
  const activeGame = spotlightList[safeIndex];

  if (!activeGame) return null;

  const inLibrary = isInLibrary(activeGame.id);

  return (
    <section
      aria-label="Featured catalog spotlight"
      className="relative w-full overflow-hidden border-b border-border bg-[#0a0a0a] text-[#efefef]"
    >
      {/* Full-bleed artwork stage with calm left reading plane */}
      <div className="pointer-events-none absolute inset-0">
        <img
          key={activeGame.id}
          src={activeGame.hero_image || activeGame.cover_image || "/fallback-cover.svg"}
          alt=""
          className="h-full w-full object-cover object-center opacity-55 transition-opacity duration-200"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = "/fallback-cover.svg";
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0a] via-[#0a0a0a]/88 to-[#0a0a0a]/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-transparent to-[#0a0a0a]/45" />
      </div>

      <div className="relative z-10 w-full max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10 pt-10 pb-8 sm:pt-14 sm:pb-10 lg:pt-16 lg:pb-12 flex flex-col justify-between min-h-[480px] lg:min-h-[560px] gap-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7 space-y-5">
            <div className="hero-enter-support flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#a3a3a3]">
              <span className="inline-flex items-center gap-2 font-medium text-[#efefef]">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                Spotlight
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeGame.developer}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{activeGame.release_year}</span>
              <span aria-hidden="true">·</span>
              <span>{activeGame.genres.slice(0, 2).join(", ")}</span>
            </div>

            <h1 className="hero-enter-lead font-display text-[clamp(2rem,4.5vw,3.75rem)] font-semibold tracking-[-0.045em] leading-[1.05] text-[#ffffff]">
              {activeGame.title}
            </h1>

            <p className="hero-enter-support text-[15px] sm:text-base text-[#c4c4c4] leading-relaxed max-w-[56ch] line-clamp-3">
              {activeGame.description}
            </p>

            <div className="hero-enter-controls flex flex-wrap items-center gap-2.5 pt-1">
              <Button
                type="button"
                size="lg"
                onClick={() => onOpenDetails(activeGame.id)}
                className="h-11 px-5"
              >
                Open title
                <ArrowUpRight className="h-4 w-4" />
              </Button>

              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={(e) => onLibraryAction(e, activeGame)}
                className="h-11 px-5 border-white/20 bg-white/8 text-white hover:bg-white/15 hover:border-white/35"
              >
                {inLibrary ? (
                  <>
                    <Check className="h-4 w-4" />
                    In collection
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    Add to collection
                  </>
                )}
              </Button>

              <Button
                type="button"
                size="lg"
                variant="ghost"
                onClick={() => onInspectGame(activeGame)}
                className="h-11 px-4 text-[#d4d4d4] hover:text-white hover:bg-white/10"
              >
                Quick peek
              </Button>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-row lg:flex-col items-center lg:items-end justify-between gap-4">
            <div className="text-left lg:text-right">
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                {formatTitleCount(totalGames)}
              </p>
              <p className="text-xs sm:text-sm text-[#a3a3a3]">
                Indexed across PC, PlayStation, Xbox, and Switch
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isRandomLoading}
              onClick={onSurpriseMe}
              className="h-9 px-3.5 border-white/18 bg-black/50 text-white hover:bg-white/12 hover:border-white/35"
            >
              <Shuffle className="h-3.5 w-3.5 text-[#f25c6e]" />
              {isRandomLoading ? "Picking..." : "Random title"}
            </Button>
          </div>
        </div>

        {/* 4-title live Spotlight Switcher Strip */}
        <div
          role="group"
          aria-label="Switch spotlight title"
          className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 pt-2"
        >
          {spotlightList.map((game, idx) => {
            const selected = idx === safeIndex;
            return (
              <button
                key={game.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setSelectedIndex(idx)}
                className={`pressable relative group flex items-center gap-3 overflow-hidden rounded-xl border p-2.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  selected
                    ? "border-white/35 bg-white/12"
                    : "border-white/10 bg-black/45 hover:bg-white/8 hover:border-white/22"
                }`}
              >
                {selected && (
                  <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-primary" />
                )}
                <img
                  src={game.cover_image || "/fallback-cover.svg"}
                  alt=""
                  className="h-11 w-16 rounded-md object-cover shrink-0 bg-[#1a1a1a]"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-xs sm:text-[13px] font-semibold text-white">
                    {game.title}
                  </p>
                  <p className="truncate font-mono tabular-nums text-[11px] text-[#a3a3a3]">
                    {game.release_year} · {game.genres[0] ?? "Game"}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
