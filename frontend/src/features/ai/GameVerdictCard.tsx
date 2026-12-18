import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Loader2, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { extractAiErrorMessage } from "@/features/ai/aiError";
import { AiSegmentedToggle } from "@/features/ai/AiSegmentedToggle";
import { AiSetupNotice } from "@/features/ai/AiSetupNotice";
import { GameVerdictBody } from "@/features/ai/GameVerdictBody";
import { useGetAiStatusQuery, useGetGameVerdictMutation } from "@/store/api/aiApi";
import { openGameDetails } from "@/store/slices/appSlice";
import type { AppDispatch } from "@/store/store";
import type { AiLanguage } from "@/types";

interface GameVerdictCardProps {
  gameId: string;
  gameTitle: string;
  isAuthenticated: boolean;
}

const LANGUAGE_OPTIONS: readonly { value: AiLanguage; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "uk", label: "UK" },
  { value: "en", label: "EN" },
];

export function GameVerdictCard({ gameId, gameTitle, isAuthenticated }: GameVerdictCardProps) {
  const dispatch = useDispatch<AppDispatch>();
  const [language, setLanguage] = useState<AiLanguage>("auto");

  const { data: aiStatus, refetch: refetchStatus } = useGetAiStatusQuery();
  const [triggerVerdict, { data, isLoading, error, reset }] = useGetGameVerdictMutation();

  const isUnconfigured = aiStatus !== undefined && !aiStatus.configured;

  useEffect(() => {
    reset();
  }, [gameId, reset]);

  const handleGenerate = async () => {
    if (isUnconfigured) return;
    try {
      await triggerVerdict({ gameId, body: { language } }).unwrap();
    } catch {
      // Handled via RTK Query error state
    }
  };

  const handleOpenAlternative = (nextGameId: string) => {
    dispatch(openGameDetails(nextGameId));
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const errorMessage = error ? extractAiErrorMessage(error) : null;
  const activeVerdict = data && data.game_id === gameId ? data : undefined;

  return (
    <section
      aria-label={`Antigravity field notes for ${gameTitle}`}
      className="rounded-2xl border border-border bg-card p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-1">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-primary-text">
            Antigravity · Field Notes
          </p>
          <h2 className="font-display text-lg font-semibold tracking-tight text-foreground">
            {isAuthenticated ? "Personal fit verdict" : "Editorial brief"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <AiSegmentedToggle
            label="Verdict language"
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
            onClick={() => void handleGenerate()}
            className="h-9 px-3.5"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
                Evaluating...
              </>
            ) : activeVerdict ? (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                Regenerate
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                Generate Antigravity Verdict
              </>
            )}
          </Button>
        </div>
      </div>

      {isUnconfigured && (
        <AiSetupNotice compact model={aiStatus.model} onRetry={() => void refetchStatus()} />
      )}

      {isLoading && (
        <div
          className="space-y-3 animate-pulse motion-reduce:animate-none"
          aria-label="Generating verdict"
        >
          <div className="h-24 rounded-xl border border-border bg-muted/60" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="h-28 rounded-xl border border-border bg-muted/60" />
            <div className="h-28 rounded-xl border border-border bg-muted/60" />
          </div>
        </div>
      )}

      {!isLoading && errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-0.5">
            <p className="font-display text-sm font-semibold text-destructive">
              Could not generate verdict
            </p>
            <p className="text-sm text-muted-foreground">{errorMessage}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleGenerate()}
            className="shrink-0 self-start sm:self-center"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {!isLoading && !errorMessage && !activeVerdict && !isUnconfigured && (
        <p className="text-sm text-muted-foreground leading-relaxed">
          {isAuthenticated
            ? `Generate an on-demand fit score for ${gameTitle}, comparing it against your rated favorites, strengths, dealbreakers, and verified catalog alternatives.`
            : `Generate a concise editorial brief for ${gameTitle}: who it clicks for, when to skip it, and verified alternatives from the catalog.`}
        </p>
      )}

      {!isLoading && !errorMessage && activeVerdict && (
        <GameVerdictBody
          data={activeVerdict}
          isAuthenticated={isAuthenticated}
          onOpenAlternative={handleOpenAlternative}
        />
      )}
    </section>
  );
}
