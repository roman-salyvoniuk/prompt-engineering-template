import type { CatalogSortBy, Game } from "./game";
import type { PlayStatus } from "./library";

export type AppView = "catalog" | "details" | "library" | "profile" | "ai_lab";
export type AiTone = "editorial" | "playful";
export type VibeTone = AiTone;
export type GamerDnaTone = "editorial" | "roast";
export type AiLanguage = "auto" | "uk" | "en";
export type AiCommandMode = "action" | "discovery" | "general";
export type AiTheme = "light" | "dark";

export interface AiStatusResponse {
  configured: boolean;
  model: string;
}

export interface VibeMatchRequest {
  prompt: string;
  platform?: string | null;
  exclude_library?: boolean;
  tone?: VibeTone;
}

export interface VibeMatchPick {
  game: Game;
  vibe_tag: string;
  why_it_fits: string;
  ideal_session: string;
}

export interface VibeMatchResponse {
  curator_note: string;
  evening_ritual: string;
  picks: VibeMatchPick[];
  reasoning: string;
  thought_summary: string | null;
  model_used: string;
}

export interface GamerDnaRequest {
  tone?: GamerDnaTone;
  language?: AiLanguage;
}

export interface TasteTrait {
  label: string;
  evidence: string;
}

export interface GameSuggestion {
  game: Game;
  reason: string;
}

export interface GamerDnaResponse {
  archetype_title: string;
  archetype_tagline: string;
  dna_summary: string;
  taste_traits: TasteTrait[];
  blind_spots: string[];
  backlog_verdict: string;
  next_play_pick: GameSuggestion | null;
  wildcard_pick: GameSuggestion | null;
  reasoning: string;
  thought_summary: string | null;
  model_used: string;
}

export interface GameVerdictRequest {
  language?: AiLanguage;
}

export interface AlternativeGamePick {
  game: Game;
  angle: string;
}

export interface GameVerdictResponse {
  game_id: string;
  headline: string;
  match_score: number | null;
  match_label: string;
  best_for: string[];
  skip_if: string[];
  library_parallels: string[];
  similar_alternatives: AlternativeGamePick[];
  reasoning: string;
  thought_summary: string | null;
  model_used: string;
}

export interface CommandTurn {
  query: string;
  reply: string;
}

export interface AiCommandRequest {
  query: string;
  current_view: AppView;
  selected_game_id?: string | null;
  current_theme: AiTheme;
  history?: CommandTurn[];
}

export interface NavigateAction {
  type: "navigate";
  view: AppView;
  label: string;
  auto_execute: boolean;
}

export interface FilterCatalogAction {
  type: "filter_catalog";
  search: string | null;
  genre: string | null;
  platform: string | null;
  sort_by: CatalogSortBy | null;
  label: string;
  auto_execute: boolean;
}

export interface OpenGameAction {
  type: "open_game";
  game_id: string;
  game: Game;
  label: string;
  auto_execute: boolean;
}

export interface SetThemeAction {
  type: "set_theme";
  theme: AiTheme;
  label: string;
  auto_execute: boolean;
}

export interface AddToLibraryAction {
  type: "add_to_library";
  game_id: string;
  status: PlayStatus;
  game: Game;
  label: string;
  auto_execute: false;
}

export interface OpenAiLabAction {
  type: "open_ai_lab";
  prefill_prompt: string;
  label: string;
  auto_execute: boolean;
}

export type AiAction =
  | NavigateAction
  | FilterCatalogAction
  | OpenGameAction
  | SetThemeAction
  | AddToLibraryAction
  | OpenAiLabAction;

export interface AiCommandResponse {
  reply: string;
  mode: AiCommandMode;
  actions: AiAction[];
  referenced_games: Game[];
  reasoning: string;
  thought_summary: string | null;
  model_used: string;
}
