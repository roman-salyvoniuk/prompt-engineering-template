import {
  ArrowRight,
  Check,
  Compass,
  Moon,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Sun,
} from "lucide-react";
import { getActionKey } from "@/features/ai/useCommandCopilot";
import type { AiAction, Game, PlayStatus } from "@/types";

const STATUS_LABELS: Record<PlayStatus, string> = {
  want_to_play: "Want to Play",
  playing: "Playing",
  completed: "Completed",
};

function ActionIcon({ action }: { action: AiAction }) {
  switch (action.type) {
    case "navigate":
      return <Compass className="h-3.5 w-3.5 shrink-0" />;
    case "filter_catalog":
      return <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />;
    case "open_game":
      return <ArrowRight className="h-3.5 w-3.5 shrink-0" />;
    case "set_theme":
      return action.theme === "dark" ? (
        <Moon className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <Sun className="h-3.5 w-3.5 shrink-0" />
      );
    case "add_to_library":
      return <Plus className="h-3.5 w-3.5 shrink-0" />;
    case "open_ai_lab":
      return <Sparkles className="h-3.5 w-3.5 shrink-0" />;
  }
}

interface CommandCopilotActionsProps {
  actions: AiAction[];
  referencedGames: Game[];
  appliedKeys: string[];
  addingGameId: string | null;
  isInLibrary: (gameId: string) => boolean;
  onExecuteAction: (action: AiAction, key: string) => void;
  onSelectGame: (gameId: string) => void;
}

export function CommandCopilotActions({
  actions,
  referencedGames,
  appliedKeys,
  addingGameId,
  isInLibrary,
  onExecuteAction,
  onSelectGame,
}: CommandCopilotActionsProps) {
  return (
    <>
      {actions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {actions.map((action, index) => {
            const key = getActionKey(action, index);
            const isApplied = appliedKeys.includes(key);
            const alreadyOwned = action.type === "add_to_library" && isInLibrary(action.game_id);
            const isAdding = action.type === "add_to_library" && addingGameId === action.game_id;
            const isConfirmMutation =
              action.type === "add_to_library" && !alreadyOwned && !isApplied;

            return (
              <button
                key={key}
                type="button"
                disabled={isAdding || alreadyOwned}
                onClick={() => onExecuteAction(action, key)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-60 disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isConfirmMutation
                    ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
                    : "border-border bg-card text-foreground hover:bg-accent"
                }`}
              >
                {isApplied || alreadyOwned ? (
                  <Check className="h-3.5 w-3.5 text-primary-text shrink-0" />
                ) : (
                  <ActionIcon action={action} />
                )}
                <span>
                  {action.type === "add_to_library"
                    ? alreadyOwned || isApplied
                      ? `${action.game.title} in collection`
                      : isAdding
                        ? `Adding ${action.game.title}...`
                        : `${action.label} (${STATUS_LABELS[action.status]})`
                    : action.label}
                </span>
                {isApplied && action.type !== "add_to_library" && (
                  <span className="font-mono text-[10px] text-muted-foreground">Applied</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {referencedGames.length > 0 && (
        <div className="space-y-1 border-t border-border pt-2.5">
          <p className="text-[11px] font-medium text-muted-foreground">Referenced titles</p>
          {referencedGames.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => onSelectGame(game.id)}
              className="flex w-full items-center justify-between gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-accent cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={game.cover_image || "/fallback-cover.svg"}
                  alt=""
                  className="h-8 w-12 rounded object-cover bg-muted shrink-0 cover-frame"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-foreground">{game.title}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {game.developer} · {game.genres.slice(0, 2).join(", ")}
                  </p>
                </div>
              </div>
              <span className="font-mono tabular-nums text-[11px] text-muted-foreground shrink-0">
                {game.release_year}
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
