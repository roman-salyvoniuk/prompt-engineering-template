import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLibrary } from "@/hooks/useLibrary";
import { useTheme } from "@/hooks/useTheme";
import { useGetAiStatusQuery, useRunAiCommandMutation } from "@/store/api/aiApi";
import { useAddToLibraryMutation } from "@/store/api/libraryApi";
import {
  applyCatalogFilters,
  openAiLabWithPrompt,
  openGameDetails,
  setCurrentView,
} from "@/store/slices/appSlice";
import type { AppDispatch, RootState } from "@/store/store";
import type { AiAction, AiCommandResponse, CommandTurn } from "@/types";

const MAX_HISTORY_TURNS = 3;

function extractApiError(error: unknown): string {
  if (typeof error === "object" && error !== null && "data" in error) {
    const data = (error as { data?: unknown }).data;
    if (typeof data === "object" && data !== null && "detail" in data) {
      const detail = (data as { detail?: unknown }).detail;
      if (typeof detail === "string" && detail.trim()) {
        return detail;
      }
    }
  }
  return "Antigravity could not complete that request. Check backend status and try again.";
}

export function getActionKey(action: AiAction, index: number): string {
  switch (action.type) {
    case "open_game":
    case "add_to_library":
      return `${action.type}:${action.game_id}:${index}`;
    case "navigate":
      return `${action.type}:${action.view}:${index}`;
    case "set_theme":
      return `${action.type}:${action.theme}:${index}`;
    default:
      return `${action.type}:${index}`;
  }
}

interface UseCommandCopilotOptions {
  open: boolean;
  onCloseDialog: () => void;
}

export function useCommandCopilot({ open, onCloseDialog }: UseCommandCopilotOptions) {
  const dispatch = useDispatch<AppDispatch>();
  const currentView = useSelector((state: RootState) => state.app.currentView);
  const selectedGameId = useSelector((state: RootState) => state.app.selectedGameId);
  const { theme, setTheme } = useTheme();
  const { isAuthenticated, openLoginModal } = useAuth();
  const { isInLibrary } = useLibrary();

  const { data: aiStatus, refetch: refetchStatus } = useGetAiStatusQuery(undefined, {
    skip: !open,
  });
  const [runAiCommand, { isLoading }] = useRunAiCommandMutation();
  const [addToLibraryMutation] = useAddToLibraryMutation();

  const [history, setHistory] = useState<CommandTurn[]>([]);
  const [lastQuery, setLastQuery] = useState("");
  const [lastResponse, setLastResponse] = useState<AiCommandResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [appliedKeys, setAppliedKeys] = useState<string[]>([]);
  const [addingGameId, setAddingGameId] = useState<string | null>(null);

  const isConfigured = aiStatus?.configured ?? true;

  const executeAction = async (
    action: AiAction,
    actionKey: string,
    options?: { fromAuto?: boolean }
  ): Promise<boolean> => {
    const fromAuto = options?.fromAuto ?? false;

    if (action.type === "add_to_library") {
      if (fromAuto) return false;
      if (!isAuthenticated) {
        onCloseDialog();
        openLoginModal();
        toast.info("Sign in to add titles to your collection.");
        return false;
      }
      if (isInLibrary(action.game_id)) {
        toast.info(`${action.game.title} is already in your collection.`);
        setAppliedKeys((prev) => (prev.includes(actionKey) ? prev : [...prev, actionKey]));
        return false;
      }
      setAddingGameId(action.game_id);
      try {
        await addToLibraryMutation({ game_id: action.game_id, status: action.status }).unwrap();
        toast.success(`Added ${action.game.title} to your collection.`);
        setAppliedKeys((prev) => (prev.includes(actionKey) ? prev : [...prev, actionKey]));
        return true;
      } catch (err) {
        toast.error(extractApiError(err));
        return false;
      } finally {
        setAddingGameId(null);
      }
    }

    switch (action.type) {
      case "set_theme":
        setTheme(action.theme);
        toast.success(action.label || `Switched to ${action.theme} mode.`);
        break;
      case "navigate":
        dispatch(setCurrentView(action.view));
        window.scrollTo({ top: 0, behavior: "instant" });
        toast.success(action.label);
        break;
      case "filter_catalog":
        dispatch(
          applyCatalogFilters({
            search: action.search ?? "",
            genre: action.genre?.trim() || "All",
            platform: action.platform?.trim() || "All",
            sortBy: action.sort_by ?? "release_year_desc",
          })
        );
        dispatch(setCurrentView("catalog"));
        window.scrollTo({ top: 0, behavior: "instant" });
        toast.success(action.label);
        break;
      case "open_game":
        dispatch(openGameDetails(action.game_id));
        window.scrollTo({ top: 0, behavior: "instant" });
        toast.success(action.label);
        break;
      case "open_ai_lab":
        dispatch(openAiLabWithPrompt(action.prefill_prompt));
        window.scrollTo({ top: 0, behavior: "instant" });
        toast.success(action.label);
        break;
    }

    setAppliedKeys((prev) => (prev.includes(actionKey) ? prev : [...prev, actionKey]));
    if (!fromAuto && action.type !== "set_theme") {
      onCloseDialog();
    }
    return true;
  };

  const submitPrompt = async (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed || isLoading || !isConfigured) return;

    setLastQuery(trimmed);
    setErrorMessage(null);
    setAppliedKeys([]);

    try {
      const response = await runAiCommand({
        query: trimmed.slice(0, 500),
        current_view: currentView,
        selected_game_id: selectedGameId,
        current_theme: theme,
        history: history.slice(-MAX_HISTORY_TURNS),
      }).unwrap();

      setLastResponse(response);
      const replyExcerpt = response.reply.trim().slice(0, 2000) || "Done.";
      setHistory((prev) =>
        [...prev, { query: trimmed.slice(0, 500), reply: replyExcerpt }].slice(-MAX_HISTORY_TURNS)
      );

      const hasPendingMutation = response.actions.some(
        (action) => action.type === "add_to_library"
      );
      let navigatedAway = false;

      for (const [index, action] of response.actions.entries()) {
        if (action.type !== "add_to_library" && action.auto_execute) {
          const key = getActionKey(action, index);
          await executeAction(action, key, { fromAuto: true });
          if (action.type !== "set_theme") {
            navigatedAway = true;
          }
        }
      }

      if (navigatedAway && !hasPendingMutation) {
        onCloseDialog();
      }
    } catch (err) {
      setErrorMessage(extractApiError(err));
    }
  };

  const clearSession = () => {
    setHistory([]);
    setLastQuery("");
    setLastResponse(null);
    setErrorMessage(null);
    setAppliedKeys([]);
  };

  return {
    isConfigured,
    isLoading,
    history,
    lastQuery,
    lastResponse,
    errorMessage,
    appliedKeys,
    addingGameId,
    isInLibrary,
    submitPrompt,
    retryLastPrompt: () => {
      if (lastQuery) void submitPrompt(lastQuery);
    },
    refetchStatus: () => {
      void refetchStatus();
    },
    executeAction,
    clearSession,
  };
}

export type CommandCopilotState = ReturnType<typeof useCommandCopilot>;
