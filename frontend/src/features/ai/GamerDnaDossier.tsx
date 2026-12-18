import type * as React from "react";
import { ArrowUpRight, Check, EyeOff, Play, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AiReasoningBlock } from "@/features/ai/AiReasoningBlock";
import type { Game, GamerDnaResponse, GamerDnaTone, GameSuggestion, LibraryEntry } from "@/types";

interface DossierPickCardProps {
  eyebrow: string;
  accentEyebrow?: boolean;
  pick: GameSuggestion;
  actionButton: React.ReactNode;
  onOpenGame: (gameId: string) => void;
}

function DossierPickCard({
  eyebrow,
  accentEyebrow = false,
  pick,
  actionButton,
  onOpenGame,
}: DossierPickCardProps) {
  return (
    <div className="rounded-xl border border-border bg-background p-4 flex flex-col justify-between gap-4">
      <div className="flex gap-3.5 items-start">
        <img
          src={pick.game.cover_image || "/fallback-cover.svg"}
          alt={pick.game.title}
          className="h-16 w-28 shrink-0 rounded-lg object-cover border border-border bg-muted"
          loading="lazy"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = "/fallback-cover.svg";
          }}
        />
        <div className="min-w-0 space-y-1">
          <span
            className={`font-mono text-[11px] uppercase tracking-[0.08em] ${
              accentEyebrow ? "text-primary-text" : "text-muted-foreground"
            }`}
          >
            {eyebrow}
          </span>
          <h4 className="font-display text-base font-semibold text-foreground truncate">
            {pick.game.title}
          </h4>
          <p className="text-xs text-muted-foreground leading-relaxed">{pick.reason}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <Button type="button" size="sm" variant="outline" onClick={() => onOpenGame(pick.game.id)}>
          Open title
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Button>
        {actionButton}
      </div>
    </div>
  );
}

interface GamerDnaDossierProps {
  data: GamerDnaResponse;
  tone: GamerDnaTone;
  isMutating: boolean;
  isInLibrary: (gameId: string) => boolean;
  getEntryForGame: (gameId: string) => LibraryEntry | undefined;
  onOpenGame: (gameId: string) => void;
  onStartPlaying: (game: Game) => void;
  onAddWildcard: (game: Game) => void;
}

export function GamerDnaDossier({
  data,
  tone,
  isMutating,
  isInLibrary,
  getEntryForGame,
  onOpenGame,
  onStartPlaying,
  onAddWildcard,
}: GamerDnaDossierProps) {
  const nextPick = data.next_play_pick;
  const wildcardPick = data.wildcard_pick;
  const nextEntry = nextPick ? getEntryForGame(nextPick.game.id) : undefined;
  const isAlreadyPlaying = nextEntry?.status === "playing";
  const wildcardSaved = wildcardPick ? isInLibrary(wildcardPick.game.id) : false;

  return (
    <div className="space-y-6 pt-2">
      <div className="rounded-xl border border-border bg-muted/40 p-5 space-y-3 border-l-2 border-l-primary">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-primary-text">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {tone === "roast" ? "Roast dossier" : "Editorial dossier"}
          </span>
          <span className="font-mono text-[11px] text-muted-foreground">{data.model_used}</span>
        </div>

        <div className="space-y-1">
          <h3 className="font-display text-2xl sm:text-[26px] font-semibold tracking-[-0.03em] text-foreground">
            {data.archetype_title}
          </h3>
          <p className="text-sm font-medium text-primary-text">{data.archetype_tagline}</p>
        </div>

        <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl">
          {data.dna_summary}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-3">
          <h4 className="font-display text-sm font-semibold uppercase tracking-[0.06em] text-muted-foreground">
            Signature taste traits
          </h4>
          <div className="space-y-2.5">
            {data.taste_traits.map((trait, index) => (
              <div
                key={`${trait.label}-${index}`}
                className="rounded-xl border border-border bg-background p-4 space-y-1"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-mono tabular-nums text-xs text-primary-text">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="font-display text-sm font-semibold text-foreground">
                    {trait.label}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed pl-6">
                  {trait.evidence}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-border bg-background p-4 space-y-2">
            <h4 className="font-display text-sm font-semibold text-foreground">
              Backlog reality check
            </h4>
            <p className="text-sm text-muted-foreground leading-relaxed">{data.backlog_verdict}</p>
          </div>

          {data.blind_spots.length > 0 && (
            <div className="rounded-xl border border-border bg-background p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <EyeOff className="h-4 w-4 text-primary-text" aria-hidden="true" />
                <h4 className="font-display text-sm font-semibold text-foreground">Blind spots</h4>
              </div>
              <ul className="space-y-2 text-sm text-muted-foreground leading-relaxed">
                {data.blind_spots.map((spot, idx) => (
                  <li key={`${spot}-${idx}`} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                    />
                    <span>{spot}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {(nextPick || wildcardPick) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          {nextPick && (
            <DossierPickCard
              eyebrow="Play next from backlog"
              accentEyebrow
              pick={nextPick}
              onOpenGame={onOpenGame}
              actionButton={
                <Button
                  type="button"
                  size="sm"
                  variant={isAlreadyPlaying ? "secondary" : "default"}
                  disabled={isMutating || isAlreadyPlaying}
                  onClick={() => onStartPlaying(nextPick.game)}
                >
                  {isAlreadyPlaying ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Playing now
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      Start playing
                    </>
                  )}
                </Button>
              }
            />
          )}

          {wildcardPick && (
            <DossierPickCard
              eyebrow="Catalog wildcard"
              pick={wildcardPick}
              onOpenGame={onOpenGame}
              actionButton={
                <Button
                  type="button"
                  size="sm"
                  variant={wildcardSaved ? "secondary" : "default"}
                  disabled={isMutating}
                  onClick={() => onAddWildcard(wildcardPick.game)}
                >
                  {wildcardSaved ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      In collection
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" />
                      Add to collection
                    </>
                  )}
                </Button>
              }
            />
          )}
        </div>
      )}

      <AiReasoningBlock
        reasoning={data.reasoning}
        thoughtSummary={data.thought_summary}
        label="Evaluation reasoning"
      />
    </div>
  );
}
