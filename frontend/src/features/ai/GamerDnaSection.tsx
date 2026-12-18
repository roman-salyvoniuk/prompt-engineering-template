import { useState } from "react";
import { useDispatch } from "react-redux";
import { Compass, Dna, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { extractAiErrorMessage } from "@/features/ai/aiError";
import { AiSegmentedToggle } from "@/features/ai/AiSegmentedToggle";
import { AiSetupNotice } from "@/features/ai/AiSetupNotice";
import { GamerDnaDossier } from "@/features/ai/GamerDnaDossier";
import { useLibrary } from "@/hooks/useLibrary";
import { useAnalyzeGamerDnaMutation, useGetAiStatusQuery } from "@/store/api/aiApi";
import { openGameDetails, openStatusDialog, setCurrentView } from "@/store/slices/appSlice";
import type { AppDispatch } from "@/store/store";
import type { AiLanguage, Game, GamerDnaTone } from "@/types";

interface GamerDnaSectionProps {
  totalGames: number;
}

const TONE_OPTIONS: readonly { value: GamerDnaTone; label: string }[] = [
  { value: "editorial", label: "Editorial" },
  { value: "roast", label: "Roast" },
];

const LANGUAGE_OPTIONS: readonly { value: AiLanguage; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "uk", label: "UK" },
  { value: "en", label: "EN" },
];

export function GamerDnaSection({ totalGames }: GamerDnaSectionProps) {
  const dispatch = useDispatch<AppDispatch>();
  const { isInLibrary, getEntryForGame, addToLibrary, updateEntry, isMutating } = useLibrary();

  const [tone, setTone] = useState<GamerDnaTone>("editorial");
  const [generatedTone, setGeneratedTone] = useState<GamerDnaTone>("editorial");
  const [language, setLanguage] = useState<AiLanguage>("auto");

  const { data: aiStatus, refetch: refetchStatus } = useGetAiStatusQuery();
  const [triggerAnalyze, { data, isLoading, error }] = useAnalyzeGamerDnaMutation();

  const isUnconfigured = aiStatus !== undefined && !aiStatus.configured;

  const runAnalysis = async () => {
    if (totalGames === 0 || isUnconfigured) return;
    const requestedTone = tone;
    try {
      await triggerAnalyze({ tone: requestedTone, language }).unwrap();
      setGeneratedTone(requestedTone);
    } catch {
      // Handled via RTK Query error state
    }
  };

  const handleOpenGame = (gameId: string) => {
    dispatch(openGameDetails(gameId));
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const handleStartPlaying = async (game: Game) => {
    try {
      const existing = getEntryForGame(game.id);
      if (existing) {
        await updateEntry(existing.id, { status: "playing" });
      } else {
        const created = await addToLibrary(game.id);
        if (created) await updateEntry(created.id, { status: "playing" });
      }
      toast.success(`Moved ${game.title} to Currently playing`);
    } catch {
      toast.error(`Could not update status for ${game.title}.`);
    }
  };

  const handleAddWildcard = async (game: Game) => {
    const existing = getEntryForGame(game.id);
    if (existing) {
      dispatch(openStatusDialog(existing));
      return;
    }
    try {
      const created = await addToLibrary(game.id);
      if (created) toast.success(`Added ${game.title} to your collection`);
    } catch {
      toast.error(`Could not add ${game.title}. Try again.`);
    }
  };

  const errorMessage = error ? extractAiErrorMessage(error) : null;

  return (
    <section
      aria-label="Antigravity Gamer DNA Dossier"
      className="rounded-2xl border border-border bg-card p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-primary-text">
            Antigravity · Taste Lab
          </p>
          <h2 className="font-display text-xl font-semibold tracking-tight text-foreground">
            Gamer DNA Dossier & Backlog Check
          </h2>
          <p className="text-sm text-muted-foreground">
            Synthesizes your saved titles, ratings, favorites, and notes into an editorial taste
            profile.
          </p>
        </div>

        {totalGames > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            <AiSegmentedToggle
              label="Dossier tone"
              value={tone}
              options={TONE_OPTIONS}
              disabled={isLoading}
              onChange={setTone}
            />
            <AiSegmentedToggle
              label="Dossier language"
              value={language}
              options={LANGUAGE_OPTIONS}
              disabled={isLoading}
              mono
              onChange={setLanguage}
            />
            <Button
              type="button"
              size="sm"
              disabled={isLoading || isUnconfigured}
              onClick={() => void runAnalysis()}
              className="h-9 px-4"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
                  Analyzing...
                </>
              ) : data ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh analysis
                </>
              ) : (
                <>
                  <Dna className="h-3.5 w-3.5" />
                  Analyze my Gamer DNA
                </>
              )}
            </Button>
          </div>
        )}
      </div>

      {isUnconfigured && (
        <AiSetupNotice compact model={aiStatus.model} onRetry={() => void refetchStatus()} />
      )}

      {totalGames === 0 && (
        <div className="rounded-xl border border-border bg-muted/40 p-6 text-center space-y-3">
          <p className="font-display text-base font-semibold text-foreground">
            Your collection is empty
          </p>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Add a few games from the catalog first so Antigravity has real titles, statuses, and
            ratings to analyze.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => dispatch(setCurrentView("catalog"))}
          >
            <Compass className="h-3.5 w-3.5" />
            Browse catalog
          </Button>
        </div>
      )}

      {totalGames > 0 && isLoading && (
        <div
          className="space-y-4 animate-pulse motion-reduce:animate-none"
          aria-label="Generating Gamer DNA dossier"
        >
          <div className="h-28 rounded-xl border border-border bg-muted/60" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 h-44 rounded-xl border border-border bg-muted/60" />
            <div className="lg:col-span-5 h-44 rounded-xl border border-border bg-muted/60" />
          </div>
        </div>
      )}

      {totalGames > 0 && !isLoading && errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-0.5">
            <p className="font-display text-sm font-semibold text-destructive">
              Could not generate Gamer DNA
            </p>
            <p className="text-sm text-muted-foreground">{errorMessage}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void runAnalysis()}
            className="shrink-0 self-start sm:self-center"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {totalGames > 0 && !isLoading && !errorMessage && !data && !isUnconfigured && (
        <p className="text-sm text-muted-foreground leading-relaxed">
          Run on demand to uncover your player archetype, evidence-backed taste traits, genre blind
          spots, a backlog reality check, and two verified game picks tailored to your collection.
        </p>
      )}

      {totalGames > 0 && !isLoading && !errorMessage && data && (
        <GamerDnaDossier
          data={data}
          tone={generatedTone}
          isMutating={isMutating}
          isInLibrary={isInLibrary}
          getEntryForGame={getEntryForGame}
          onOpenGame={handleOpenGame}
          onStartPlaying={(game) => void handleStartPlaying(game)}
          onAddWildcard={(game) => void handleAddWildcard(game)}
        />
      )}
    </section>
  );
}
