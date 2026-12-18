import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import { extractAiErrorMessage } from "@/features/ai/aiError";
import { AiLabComposer } from "@/features/ai/AiLabComposer";
import { AiLabResults } from "@/features/ai/AiLabResults";
import { AiSetupNotice } from "@/features/ai/AiSetupNotice";
import { useAuth } from "@/hooks/useAuth";
import { useLibrary } from "@/hooks/useLibrary";
import { useGetAiStatusQuery, useVibeMatchMutation } from "@/store/api/aiApi";
import {
  clearAiLabPrefillPrompt,
  openGameDetails,
  openStatusDialog,
} from "@/store/slices/appSlice";
import type { AppDispatch, RootState } from "@/store/store";
import type { AiTone, Game } from "@/types";

export function AiLabPage() {
  const dispatch = useDispatch<AppDispatch>();
  const prefillPrompt = useSelector((state: RootState) => state.app.aiLabPrefillPrompt);
  const { isAuthenticated } = useAuth();
  const { isInLibrary, getEntryForGame, addToLibrary, isMutating } = useLibrary();

  const [prompt, setPrompt] = useState(() => (prefillPrompt ? prefillPrompt.slice(0, 500) : ""));
  const [syncedPrefill, setSyncedPrefill] = useState<string | null>(prefillPrompt);
  const [platform, setPlatform] = useState<string>("All");
  const [tone, setTone] = useState<AiTone>("editorial");
  const [excludeLibrary, setExcludeLibrary] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  if (prefillPrompt !== syncedPrefill) {
    setSyncedPrefill(prefillPrompt);
    if (prefillPrompt) {
      setPrompt(prefillPrompt.slice(0, 500));
    }
  }

  const { data: aiStatus, refetch: refetchStatus } = useGetAiStatusQuery();
  const [triggerVibeMatch, { data, isLoading, error }] = useVibeMatchMutation();

  const isUnconfigured = aiStatus !== undefined && !aiStatus.configured;
  const trimmedPrompt = prompt.trim();
  const canSubmit = trimmedPrompt.length >= 3 && !isLoading && !isUnconfigured;

  useEffect(() => {
    if (!prefillPrompt) return;
    dispatch(clearAiLabPrefillPrompt());
    textareaRef.current?.focus();
  }, [prefillPrompt, dispatch]);

  const runMatch = async (overridePrompt?: string) => {
    const queryText = (overridePrompt ?? prompt).trim();
    if (queryText.length < 3 || isUnconfigured) return;
    try {
      await triggerVibeMatch({
        prompt: queryText,
        platform: platform !== "All" ? platform : null,
        exclude_library: isAuthenticated ? excludeLibrary : false,
        tone,
      }).unwrap();
    } catch {
      // Handled via RTK Query error state
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runMatch();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && canSubmit) {
      e.preventDefault();
      void runMatch();
    }
  };

  const handleOpenGame = (gameId: string) => {
    dispatch(openGameDetails(gameId));
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const handleLibraryAction = async (game: Game) => {
    const entry = getEntryForGame(game.id);
    if (entry) {
      dispatch(openStatusDialog(entry));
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
    <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10 py-8 sm:py-10 space-y-8">
      <header className="pb-6 border-b border-border flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="hero-enter-support font-mono text-xs uppercase tracking-[0.12em] text-primary-text">
            Antigravity · Curator & Taste Lab
          </p>
          <h1 className="hero-enter-lead font-display text-[clamp(1.75rem,3vw,2.5rem)] font-semibold tracking-[-0.035em] text-foreground leading-tight">
            Vibe & Reference Matcher
          </h1>
          <p className="hero-enter-support text-sm sm:text-[15px] text-muted-foreground leading-relaxed">
            Describe a mood, book, film, album, or play window. Antigravity curates verified picks
            from the GameLibrary index and replies in your language.
          </p>
        </div>

        {aiStatus && (
          <div className="hero-enter-support inline-flex items-center gap-2 self-start md:self-end rounded-lg border border-border bg-card px-3 py-1.5 font-mono text-xs text-muted-foreground">
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                aiStatus.configured ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
            <span>{aiStatus.configured ? aiStatus.model : "Setup required"}</span>
          </div>
        )}
      </header>

      {isUnconfigured && (
        <AiSetupNotice model={aiStatus.model} onRetry={() => void refetchStatus()} />
      )}

      <AiLabComposer
        textareaRef={textareaRef}
        prompt={prompt}
        platform={platform}
        tone={tone}
        excludeLibrary={excludeLibrary}
        isAuthenticated={isAuthenticated}
        isLoading={isLoading}
        canSubmit={canSubmit}
        onPromptChange={setPrompt}
        onPlatformChange={setPlatform}
        onToneChange={setTone}
        onToggleExcludeLibrary={() => setExcludeLibrary((prev) => !prev)}
        onSubmit={handleSubmit}
        onKeyDown={handleKeyDown}
      />

      <AiLabResults
        data={data}
        isLoading={isLoading}
        errorMessage={errorMessage}
        isMutating={isMutating}
        isInLibrary={isInLibrary}
        getEntryForGame={getEntryForGame}
        onRetry={() => void runMatch()}
        onOpenGame={handleOpenGame}
        onLibraryAction={handleLibraryAction}
      />
    </div>
  );
}
