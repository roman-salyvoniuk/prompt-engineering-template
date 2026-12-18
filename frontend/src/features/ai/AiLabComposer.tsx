import type * as React from "react";
import { ChevronDown, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { VIBE_PRESETS } from "@/features/ai/aiPresets";
import { AVAILABLE_PLATFORMS } from "@/hooks/useCatalogFilters";
import type { AiTone } from "@/types";

interface AiLabComposerProps {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  prompt: string;
  platform: string;
  tone: AiTone;
  excludeLibrary: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;
  canSubmit: boolean;
  onPromptChange: (value: string) => void;
  onPlatformChange: (value: string) => void;
  onToneChange: (value: AiTone) => void;
  onToggleExcludeLibrary: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
}

export function AiLabComposer({
  textareaRef,
  prompt,
  platform,
  tone,
  excludeLibrary,
  isAuthenticated,
  isLoading,
  canSubmit,
  onPromptChange,
  onPlatformChange,
  onToneChange,
  onToggleExcludeLibrary,
  onSubmit,
  onKeyDown,
}: AiLabComposerProps) {
  const handlePresetClick = (presetPrompt: string) => {
    onPromptChange(presetPrompt);
    textareaRef.current?.focus();
  };

  return (
    <form
      onSubmit={onSubmit}
      className="hero-enter-controls rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5"
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="ai-lab-prompt" className="text-sm font-medium text-foreground">
            What are you in the mood for?
          </Label>
          <span className="font-mono tabular-nums text-xs text-muted-foreground">
            {prompt.length} / 500
          </span>
        </div>
        <Textarea
          ref={textareaRef}
          id="ai-lab-prompt"
          rows={3}
          maxLength={500}
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="e.g. Rainy midnight Blade Runner atmosphere with quiet investigation, or 90-minute co-op chaos..."
          disabled={isLoading}
        />
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">Quick vibe presets</p>
        <div className="flex flex-wrap gap-2">
          {VIBE_PRESETS.map((preset) => {
            const isSelected = prompt.trim() === preset.prompt;
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={isSelected}
                disabled={isLoading}
                onClick={() => handlePresetClick(preset.prompt)}
                className={`pressable rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 ${
                  isSelected
                    ? "border-primary bg-primary/10 text-primary-text"
                    : "border-border bg-background text-foreground hover:border-foreground/30 hover:bg-muted/60"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4 border-t border-border pt-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="ai-lab-platform" className="text-xs text-muted-foreground">
              Platform
            </Label>
            <div className="relative">
              <select
                id="ai-lab-platform"
                value={platform}
                onChange={(e) => onPlatformChange(e.target.value)}
                disabled={isLoading}
                className="custom-select h-9 rounded-lg border border-input bg-background pl-3 pr-8 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                {AVAILABLE_PLATFORMS.map((item) => (
                  <option key={item} value={item}>
                    {item === "All" ? "All platforms" : item}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-muted-foreground">Tone</span>
            <div
              role="group"
              aria-label="Curator tone"
              className="inline-flex h-9 items-center rounded-lg border border-input bg-background p-0.5"
            >
              {(["editorial", "playful"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={tone === option}
                  disabled={isLoading}
                  onClick={() => onToneChange(option)}
                  className={`pressable h-8 rounded-md px-3 text-xs font-medium capitalize cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    tone === option
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          {isAuthenticated && (
            <button
              type="button"
              role="switch"
              aria-checked={excludeLibrary}
              disabled={isLoading}
              onClick={onToggleExcludeLibrary}
              className="pressable inline-flex h-9 items-center gap-2.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground hover:border-foreground/30 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                aria-hidden="true"
                className={`flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                  excludeLibrary
                    ? "bg-primary justify-end"
                    : "bg-secondary border border-border justify-start"
                }`}
              >
                <span
                  className={`h-3 w-3 rounded-full ${
                    excludeLibrary ? "bg-primary-foreground" : "bg-muted-foreground"
                  }`}
                />
              </span>
              <span>Exclude my library</span>
            </button>
          )}
        </div>

        <Button type="submit" disabled={!canSubmit} className="h-9 px-5">
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
              Curating...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Curate picks
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
