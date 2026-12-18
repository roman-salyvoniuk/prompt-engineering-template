from collections.abc import Sequence

from fastapi import HTTPException, status

from app.models.ai import (
    AiAction,
    AiCommandRequest,
    AiCommandResponse,
    AiStatusResponse,
    GamerDnaRequest,
    GamerDnaResponse,
    GameVerdictRequest,
    GameVerdictResponse,
    RawAiCommandOutput,
    RawGamerDnaOutput,
    RawGameVerdictOutput,
    RawVibeMatchOutput,
    VibeMatchRequest,
    VibeMatchResponse,
)
from app.models.user import UserResponse
from app.repositories.game_repository import GameRepository
from app.repositories.library_repository import LibraryRepository
from app.services.ai_catalog_matcher import AiCatalogMatcher
from app.services.ai_grounding import (
    hydrate_alternatives,
    hydrate_referenced_games,
    hydrate_suggestion,
    hydrate_vibe_picks,
    validate_command_action,
)
from app.services.ai_prompts import (
    build_command_prompts,
    build_game_verdict_prompts,
    build_gamer_dna_prompts,
    build_vibe_match_prompts,
    resolve_target_language,
    summarize_user_library,
)
from app.types.ai import AiClientProtocol


def _resolve_reasoning(raw_reasoning: str, thought_summary: str | None) -> str:
    cleaned = raw_reasoning.strip()
    if cleaned:
        return cleaned
    return (thought_summary or "").strip()


class AiService:
    """Domain service for Antigravity Curator & Taste Lab and Command Copilot."""

    def __init__(
        self,
        *,
        ai_client: AiClientProtocol,
        game_repo: GameRepository,
        library_repo: LibraryRepository,
        catalog_matcher: AiCatalogMatcher,
    ) -> None:
        self._ai_client = ai_client
        self._game_repo = game_repo
        self._library_repo = library_repo
        self._catalog_matcher = catalog_matcher

    def get_status(self) -> AiStatusResponse:
        return AiStatusResponse(
            configured=self._ai_client.configured,
            model=self._ai_client.primary_model,
        )

    def vibe_match(
        self,
        req: VibeMatchRequest,
        current_user: UserResponse | None,
    ) -> VibeMatchResponse:
        prompt_text = req.prompt.strip()
        if len(prompt_text) < 3:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Prompt must contain at least 3 non-whitespace characters.",
            )

        platform = self._catalog_matcher.canonicalize_platform(req.platform)
        user_entries = (
            self._library_repo.list_by_user(current_user.id) if current_user is not None else []
        )
        exclude_ids = {e.game_id for e in user_entries} if req.exclude_library else set()

        candidates = self._catalog_matcher.shortlist_for_prompt(
            prompt_text,
            platform=platform,
            exclude_ids=exclude_ids,
            limit=90,
        )
        library_context: str | None = None
        if user_entries:
            library_context, _, _ = summarize_user_library(
                user_entries,
                self._game_repo,
                max_items=18,
            )

        system_instruction, prompt = build_vibe_match_prompts(
            req,
            candidates_text=self._catalog_matcher.format_candidates(candidates),
            library_context=library_context,
        )
        gen = self._ai_client.generate_structured(
            prompt=prompt,
            system_instruction=system_instruction,
            response_model=RawVibeMatchOutput,
            temperature=0.75 if req.tone == "editorial" else 0.85,
        )

        picks = hydrate_vibe_picks(
            gen.output.picks,
            self._game_repo,
            exclude_ids=exclude_ids,
            limit=4,
        )
        return VibeMatchResponse(
            curator_note=gen.output.curator_note.strip(),
            evening_ritual=gen.output.evening_ritual.strip(),
            picks=picks,
            reasoning=_resolve_reasoning(gen.output.reasoning, gen.thought_summary),
            thought_summary=gen.thought_summary,
            model_used=gen.model_used,
        )

    def gamer_dna(
        self,
        req: GamerDnaRequest,
        current_user: UserResponse,
    ) -> GamerDnaResponse:
        entries = self._library_repo.list_by_user(current_user.id)
        if not entries:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Add at least one game to your library before analyzing Gamer DNA.",
            )

        lang_code = resolve_target_language(req.language, user=current_user, entries=entries)
        user_game_ids = {entry.game_id for entry in entries}
        library_summary, top_genres, backlog_games = summarize_user_library(
            entries,
            self._game_repo,
            max_items=40,
        )
        wildcards = self._catalog_matcher.shortlist_wildcards(
            top_genres,
            exclude_ids=user_game_ids,
            limit=45,
        )
        system_instruction, prompt = build_gamer_dna_prompts(
            req,
            lang_code=lang_code,
            library_summary=library_summary,
            backlog_text=self._catalog_matcher.format_candidates(backlog_games[:20]),
            wildcard_text=self._catalog_matcher.format_candidates(wildcards),
        )
        gen = self._ai_client.generate_structured(
            prompt=prompt,
            system_instruction=system_instruction,
            response_model=RawGamerDnaOutput,
            temperature=0.8 if req.tone == "roast" else 0.7,
        )

        return GamerDnaResponse(
            archetype_title=gen.output.archetype_title.strip(),
            archetype_tagline=gen.output.archetype_tagline.strip(),
            dna_summary=gen.output.dna_summary.strip(),
            taste_traits=gen.output.taste_traits[:4],
            blind_spots=[spot.strip() for spot in gen.output.blind_spots if spot.strip()][:3],
            backlog_verdict=gen.output.backlog_verdict.strip(),
            next_play_pick=hydrate_suggestion(gen.output.next_play_pick, self._game_repo),
            wildcard_pick=hydrate_suggestion(
                gen.output.wildcard_pick,
                self._game_repo,
                forbidden_ids=user_game_ids,
            ),
            reasoning=_resolve_reasoning(gen.output.reasoning, gen.thought_summary),
            thought_summary=gen.thought_summary,
            model_used=gen.model_used,
        )

    def game_verdict(
        self,
        game_id: str,
        req: GameVerdictRequest,
        current_user: UserResponse | None,
    ) -> GameVerdictResponse:
        target = self._game_repo.get_by_id(game_id)
        if target is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Game with id {game_id} not found",
            )

        entries = (
            self._library_repo.list_by_user(current_user.id) if current_user is not None else []
        )
        has_personalization = current_user is not None and len(entries) > 0
        lang_code = resolve_target_language(req.language, user=current_user, entries=entries)
        library_summary: str | None = None
        if has_personalization:
            library_summary, _, _ = summarize_user_library(entries, self._game_repo, max_items=25)

        alternatives = self._catalog_matcher.shortlist_similar_games(target, limit=35)
        system_instruction, prompt = build_game_verdict_prompts(
            game=target,
            lang_code=lang_code,
            has_personalization=has_personalization,
            library_summary=library_summary,
            alternatives_text=self._catalog_matcher.format_candidates(alternatives),
        )
        gen = self._ai_client.generate_structured(
            prompt=prompt,
            system_instruction=system_instruction,
            response_model=RawGameVerdictOutput,
            temperature=0.65,
        )

        if has_personalization:
            raw_score = gen.output.match_score
            match_score = max(0, min(100, raw_score)) if raw_score is not None else None
            match_label = gen.output.match_label.strip() or "Personal fit"
            library_parallels = [p.strip() for p in gen.output.library_parallels if p.strip()][:4]
        else:
            match_score = None
            match_label = gen.output.match_label.strip() or "Editorial brief"
            library_parallels = []

        return GameVerdictResponse(
            game_id=target.id,
            headline=gen.output.headline.strip(),
            match_score=match_score,
            match_label=match_label,
            best_for=[item.strip() for item in gen.output.best_for if item.strip()][:3],
            skip_if=[item.strip() for item in gen.output.skip_if if item.strip()][:3],
            library_parallels=library_parallels,
            similar_alternatives=hydrate_alternatives(
                gen.output.similar_alternatives,
                self._game_repo,
                target_game_id=target.id,
                limit=3,
            ),
            reasoning=_resolve_reasoning(gen.output.reasoning, gen.thought_summary),
            thought_summary=gen.thought_summary,
            model_used=gen.model_used,
        )

    def run_command(
        self,
        req: AiCommandRequest,
        current_user: UserResponse | None,
    ) -> AiCommandResponse:
        query = req.query.strip()
        if not query:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Query cannot be empty.",
            )

        selected_game = (
            self._game_repo.get_by_id(req.selected_game_id) if req.selected_game_id else None
        )
        entries = (
            self._library_repo.list_by_user(current_user.id) if current_user is not None else []
        )
        library_summary: str | None = None
        if entries:
            library_summary, _, _ = summarize_user_library(entries, self._game_repo, max_items=15)

        always_include = {selected_game.id} if selected_game is not None else set()
        candidates = self._catalog_matcher.shortlist_for_prompt(
            query,
            always_include_ids=always_include,
            limit=50,
        )
        allowed_genres: Sequence[str] = sorted(self._catalog_matcher.get_allowed_genres().values())
        allowed_platforms: Sequence[str] = sorted(
            self._catalog_matcher.get_allowed_platforms().values()
        )
        system_instruction, prompt = build_command_prompts(
            req,
            allowed_genres=allowed_genres,
            allowed_platforms=allowed_platforms,
            selected_game=selected_game,
            library_summary=library_summary,
            candidates_text=self._catalog_matcher.format_candidates(candidates),
        )
        gen = self._ai_client.generate_structured(
            prompt=prompt,
            system_instruction=system_instruction,
            response_model=RawAiCommandOutput,
            temperature=0.5,
        )

        validated_actions: list[AiAction] = []
        for raw_action in gen.output.actions[:4]:
            parsed = validate_command_action(
                raw_action,
                fallback_prompt=query,
                game_repo=self._game_repo,
                catalog_matcher=self._catalog_matcher,
            )
            if parsed is not None:
                validated_actions.append(parsed)

        return AiCommandResponse(
            reply=gen.output.reply.strip(),
            mode=gen.output.mode,
            actions=validated_actions,
            referenced_games=hydrate_referenced_games(
                gen.output.referenced_game_ids,
                self._game_repo,
                limit=3,
            ),
            reasoning=_resolve_reasoning(gen.output.reasoning, gen.thought_summary),
            thought_summary=gen.thought_summary,
            model_used=gen.model_used,
        )
