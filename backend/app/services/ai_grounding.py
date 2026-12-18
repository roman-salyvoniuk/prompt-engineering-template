from app.models.ai import (
    AddToLibraryAction,
    AiAction,
    AlternativeGamePick,
    FilterCatalogAction,
    GameSuggestion,
    NavigateAction,
    OpenAiLabAction,
    OpenGameAction,
    RawAiAction,
    RawAlternativeGamePick,
    RawGameSuggestion,
    RawVibeMatchPick,
    SetThemeAction,
    VibeMatchPick,
)
from app.models.game import GameResponse
from app.repositories.game_repository import GameRepository
from app.services.ai_catalog_matcher import AiCatalogMatcher
from app.types.library import PlayStatus


def hydrate_vibe_picks(
    raw_picks: list[RawVibeMatchPick],
    game_repo: GameRepository,
    *,
    exclude_ids: set[str],
    limit: int = 4,
) -> list[VibeMatchPick]:
    picks: list[VibeMatchPick] = []
    seen_ids: set[str] = set()
    for raw_pick in raw_picks:
        if raw_pick.game_id in seen_ids or raw_pick.game_id in exclude_ids:
            continue
        game = game_repo.get_by_id(raw_pick.game_id)
        if game is None:
            continue
        seen_ids.add(game.id)
        picks.append(
            VibeMatchPick(
                game=GameResponse.model_validate(game),
                vibe_tag=raw_pick.vibe_tag.strip(),
                why_it_fits=raw_pick.why_it_fits.strip(),
                ideal_session=raw_pick.ideal_session.strip(),
            )
        )
        if len(picks) >= limit:
            break
    return picks


def hydrate_suggestion(
    raw: RawGameSuggestion | None,
    game_repo: GameRepository,
    *,
    forbidden_ids: set[str] | None = None,
) -> GameSuggestion | None:
    if raw is None or not raw.game_id:
        return None
    if forbidden_ids is not None and raw.game_id in forbidden_ids:
        return None
    game = game_repo.get_by_id(raw.game_id)
    if game is None:
        return None
    return GameSuggestion(game=GameResponse.model_validate(game), reason=raw.reason.strip())


def hydrate_alternatives(
    raw_alts: list[RawAlternativeGamePick],
    game_repo: GameRepository,
    *,
    target_game_id: str,
    limit: int = 3,
) -> list[AlternativeGamePick]:
    picks: list[AlternativeGamePick] = []
    seen_ids: set[str] = {target_game_id}
    for alt in raw_alts:
        if alt.game_id in seen_ids:
            continue
        alt_game = game_repo.get_by_id(alt.game_id)
        if alt_game is None:
            continue
        seen_ids.add(alt_game.id)
        picks.append(
            AlternativeGamePick(
                game=GameResponse.model_validate(alt_game),
                angle=alt.angle.strip(),
            )
        )
        if len(picks) >= limit:
            break
    return picks


def hydrate_referenced_games(
    raw_ids: list[str],
    game_repo: GameRepository,
    *,
    limit: int = 3,
) -> list[GameResponse]:
    games: list[GameResponse] = []
    seen: set[str] = set()
    for game_id in raw_ids:
        if game_id in seen:
            continue
        game = game_repo.get_by_id(game_id)
        if game is None:
            continue
        seen.add(game.id)
        games.append(GameResponse.model_validate(game))
        if len(games) >= limit:
            break
    return games


def validate_command_action(
    raw: RawAiAction,
    *,
    fallback_prompt: str,
    game_repo: GameRepository,
    catalog_matcher: AiCatalogMatcher,
) -> AiAction | None:
    label = raw.label.strip() or raw.type.replace("_", " ").title()
    if raw.type == "navigate":
        if raw.view is None:
            return None
        return NavigateAction(view=raw.view, label=label, auto_execute=raw.auto_execute)

    if raw.type == "filter_catalog":
        search = raw.search.strip() if raw.search and raw.search.strip() else None
        genre = catalog_matcher.canonicalize_genre(raw.genre)
        platform = catalog_matcher.canonicalize_platform(raw.platform)
        had_invalid = (raw.genre is not None and genre is None) or (
            raw.platform is not None and platform is None
        )
        if had_invalid and not any((search, genre, platform, raw.sort_by)):
            return None
        return FilterCatalogAction(
            search=search,
            genre=genre,
            platform=platform,
            sort_by=raw.sort_by,
            label=label,
            auto_execute=raw.auto_execute,
        )

    if raw.type == "open_game":
        game = game_repo.get_by_id(raw.game_id) if raw.game_id else None
        if game is None:
            return None
        return OpenGameAction(
            game_id=game.id,
            game=GameResponse.model_validate(game),
            label=label,
            auto_execute=raw.auto_execute,
        )

    if raw.type == "set_theme":
        if raw.theme is None:
            return None
        return SetThemeAction(theme=raw.theme, label=label, auto_execute=raw.auto_execute)

    if raw.type == "add_to_library":
        game = game_repo.get_by_id(raw.game_id) if raw.game_id else None
        if game is None:
            return None
        return AddToLibraryAction(
            game_id=game.id,
            status=raw.status or PlayStatus.WANT_TO_PLAY,
            game=GameResponse.model_validate(game),
            label=label,
            auto_execute=False,
        )

    if raw.type == "open_ai_lab":
        prefill = (
            raw.prefill_prompt.strip()
            if raw.prefill_prompt and raw.prefill_prompt.strip()
            else fallback_prompt
        )
        return OpenAiLabAction(
            prefill_prompt=prefill,
            label=label,
            auto_execute=raw.auto_execute,
        )

    return None
