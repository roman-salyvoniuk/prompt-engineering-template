from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.game import GameResponse
from app.types.ai import (
    AiCommandMode,
    AiLanguage,
    AiTone,
    AppView,
    GamerDnaTone,
    UiTheme,
)
from app.types.game import CatalogSortBy
from app.types.library import PlayStatus


class AiStatusResponse(BaseModel):
    configured: bool
    model: str


# --- Feature A: Vibe & Reference Matcher ---


class VibeMatchRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    prompt: str = Field(..., min_length=3, max_length=500)
    platform: str | None = Field(default=None, max_length=60)
    exclude_library: bool = True
    tone: AiTone = "editorial"


class VibeMatchPick(BaseModel):
    game: GameResponse
    vibe_tag: str
    why_it_fits: str
    ideal_session: str


class VibeMatchResponse(BaseModel):
    curator_note: str
    evening_ritual: str
    picks: list[VibeMatchPick]
    reasoning: str = ""
    thought_summary: str | None = None
    model_used: str


class RawVibeMatchPick(BaseModel):
    game_id: str
    vibe_tag: str
    why_it_fits: str
    ideal_session: str


class RawVibeMatchOutput(BaseModel):
    curator_note: str
    evening_ritual: str
    picks: list[RawVibeMatchPick] = Field(default_factory=list)
    reasoning: str = Field(
        default="",
        description="Post-generation reasoning explaining candidate filtering and constraint weighting.",
    )


# --- Feature B: Gamer DNA Dossier ---


class GamerDnaRequest(BaseModel):
    tone: GamerDnaTone = "editorial"
    language: AiLanguage = "auto"


class TasteTrait(BaseModel):
    label: str
    evidence: str


class GameSuggestion(BaseModel):
    game: GameResponse
    reason: str


class GamerDnaResponse(BaseModel):
    archetype_title: str
    archetype_tagline: str
    dna_summary: str
    taste_traits: list[TasteTrait]
    blind_spots: list[str]
    backlog_verdict: str
    next_play_pick: GameSuggestion | None = None
    wildcard_pick: GameSuggestion | None = None
    reasoning: str = ""
    thought_summary: str | None = None
    model_used: str


class RawGameSuggestion(BaseModel):
    game_id: str
    reason: str


class RawGamerDnaOutput(BaseModel):
    archetype_title: str
    archetype_tagline: str
    dna_summary: str
    taste_traits: list[TasteTrait] = Field(default_factory=list)
    blind_spots: list[str] = Field(default_factory=list)
    backlog_verdict: str
    next_play_pick: RawGameSuggestion | None = None
    wildcard_pick: RawGameSuggestion | None = None
    reasoning: str = Field(
        default="",
        description="Post-evaluation reasoning explaining how ratings, statuses, and genre balance shaped picks.",
    )


# --- Feature C: Game Verdict / Field Notes ---


class GameVerdictRequest(BaseModel):
    language: AiLanguage = "auto"


class AlternativeGamePick(BaseModel):
    game: GameResponse
    angle: str


class GameVerdictResponse(BaseModel):
    game_id: str
    headline: str
    match_score: int | None = Field(default=None, ge=0, le=100)
    match_label: str
    best_for: list[str]
    skip_if: list[str]
    library_parallels: list[str]
    similar_alternatives: list[AlternativeGamePick]
    reasoning: str = ""
    thought_summary: str | None = None
    model_used: str


class RawAlternativeGamePick(BaseModel):
    game_id: str
    angle: str


class RawGameVerdictOutput(BaseModel):
    headline: str
    match_score: int | None = None
    match_label: str
    best_for: list[str] = Field(default_factory=list)
    skip_if: list[str] = Field(default_factory=list)
    library_parallels: list[str] = Field(default_factory=list)
    similar_alternatives: list[RawAlternativeGamePick] = Field(default_factory=list)
    reasoning: str = Field(
        default="",
        description="Post-evaluation reasoning justifying match score/label, trade-offs, and alternatives.",
    )


# --- Feature D: Command Copilot ---


class CommandTurn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    query: str = Field(..., min_length=1, max_length=500)
    reply: str = Field(..., min_length=1, max_length=2000)


class AiCommandRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    query: str = Field(..., min_length=1, max_length=500)
    current_view: AppView = "catalog"
    selected_game_id: str | None = None
    current_theme: UiTheme = "light"
    history: list[CommandTurn] = Field(default_factory=list, max_length=3)


class NavigateAction(BaseModel):
    type: Literal["navigate"] = "navigate"
    view: AppView
    label: str
    auto_execute: bool = True


class FilterCatalogAction(BaseModel):
    type: Literal["filter_catalog"] = "filter_catalog"
    search: str | None = None
    genre: str | None = None
    platform: str | None = None
    sort_by: CatalogSortBy | None = None
    label: str
    auto_execute: bool = True


class OpenGameAction(BaseModel):
    type: Literal["open_game"] = "open_game"
    game_id: str
    game: GameResponse
    label: str
    auto_execute: bool = True


class SetThemeAction(BaseModel):
    type: Literal["set_theme"] = "set_theme"
    theme: UiTheme
    label: str
    auto_execute: bool = True


class AddToLibraryAction(BaseModel):
    type: Literal["add_to_library"] = "add_to_library"
    game_id: str
    status: PlayStatus = PlayStatus.WANT_TO_PLAY
    game: GameResponse
    label: str
    auto_execute: Literal[False] = False


class OpenAiLabAction(BaseModel):
    type: Literal["open_ai_lab"] = "open_ai_lab"
    prefill_prompt: str
    label: str
    auto_execute: bool = False


AiAction = Annotated[
    NavigateAction
    | FilterCatalogAction
    | OpenGameAction
    | SetThemeAction
    | AddToLibraryAction
    | OpenAiLabAction,
    Field(discriminator="type"),
]


class AiCommandResponse(BaseModel):
    reply: str
    mode: AiCommandMode
    actions: list[AiAction] = Field(default_factory=list)
    referenced_games: list[GameResponse] = Field(default_factory=list)
    reasoning: str = ""
    thought_summary: str | None = None
    model_used: str


class RawAiAction(BaseModel):
    type: Literal[
        "navigate",
        "filter_catalog",
        "open_game",
        "set_theme",
        "add_to_library",
        "open_ai_lab",
    ]
    label: str
    auto_execute: bool = Field(
        description=(
            "True when the user directly asks to perform a non-destructive UI action "
            "(set_theme, navigate, filter_catalog, open_game); ALWAYS false for add_to_library."
        )
    )
    view: AppView | None = None
    search: str | None = None
    genre: str | None = None
    platform: str | None = None
    sort_by: CatalogSortBy | None = None
    game_id: str | None = None
    theme: UiTheme | None = None
    status: PlayStatus | None = None
    prefill_prompt: str | None = None


class RawAiCommandOutput(BaseModel):
    reply: str
    mode: AiCommandMode
    actions: list[RawAiAction] = Field(default_factory=list)
    referenced_game_ids: list[str] = Field(default_factory=list)
    reasoning: str = Field(
        default="",
        description="Post-evaluation reasoning explaining intent classification, actions, and mutation safety.",
    )
