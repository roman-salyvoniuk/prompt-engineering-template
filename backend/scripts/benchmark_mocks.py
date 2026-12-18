"""Offline replay client conditioned on Golden Dataset cases for benchmark runs."""

from typing import Any, TypeVar

from pydantic import BaseModel

from app.models.ai import (
    RawAiAction,
    RawAiCommandOutput,
    RawAlternativeGamePick,
    RawGamerDnaOutput,
    RawGameSuggestion,
    RawGameVerdictOutput,
    RawVibeMatchOutput,
    RawVibeMatchPick,
    TasteTrait,
)
from app.types.ai import AiGenerationResult
from app.types.game import CatalogSortBy
from app.types.library import PlayStatus

TModel = TypeVar("TModel", bound=BaseModel)


class GoldenMockAiClient:
    """Offline deterministic model replay conditioned on Golden case context."""

    def __init__(self) -> None:
        self.active_case: dict[str, Any] = {}

    @property
    def configured(self) -> bool:
        return True

    @property
    def primary_model(self) -> str:
        return "golden-offline-replay"

    def generate_structured(
        self,
        *,
        prompt: str,
        system_instruction: str,
        response_model: type[TModel],
        temperature: float = 0.7,
    ) -> AiGenerationResult[TModel]:
        _ = (prompt, system_instruction, temperature)
        exp = self.active_case.get("expected", {})
        is_uk = exp.get("language") == "uk"

        if response_model is RawVibeMatchOutput:
            return self._build_vibe_match(response_model, exp, is_uk)
        if response_model is RawGamerDnaOutput:
            return self._build_gamer_dna(response_model, exp, is_uk)
        if response_model is RawGameVerdictOutput:
            return self._build_game_verdict(response_model, exp, is_uk)
        return self._build_command(response_model, exp, is_uk)

    def _build_vibe_match(
        self, response_model: type[TModel], exp: dict[str, Any], is_uk: bool
    ) -> AiGenerationResult[TModel]:
        candidate_ids = list(exp.get("shortlist_expected_any_ids", []))
        forbidden = list(exp.get("forbidden_game_ids", []))
        picks = [
            RawVibeMatchPick(
                game_id=gid,
                vibe_tag="Кураторський вибір" if is_uk else "Curated Fit",
                why_it_fits=(
                    "Точно відповідає заданому настрою та критеріям платформи."
                    if is_uk
                    else "Directly matches the requested atmosphere and platform constraints."
                ),
                ideal_session="90 хв" if is_uk else "90 min focus",
            )
            for gid in (candidate_ids + forbidden)[:4]
        ]
        if len(picks) < 2:
            picks.append(
                RawVibeMatchPick(
                    game_id="98192039-1928-4812-bb29-918273645020",
                    vibe_tag="Indie Gem",
                    why_it_fits="Balanced pacing and approachable session length.",
                    ideal_session="60 min",
                )
            )
        out = RawVibeMatchOutput(
            curator_note="Добірка сформована під ваш запит."
            if is_uk
            else "Curated selections calibrated to your prompt.",
            evening_ritual="Приглушене світло і навушники."
            if is_uk
            else "Low lights, headphones on, uninterrupted 90-minute block.",
            picks=picks,
            reasoning=(
                "Проаналізував кандидатів із каталогу, відфільтрував платформу та виключив ігри з бібліотеки."
                if is_uk
                else "Filtered catalog shortlist by mood cues, platform availability, and excluded owned entries."
            ),
        )
        return AiGenerationResult(
            output=response_model.model_validate(out),
            model_used=self.primary_model,
            thought_summary="Evaluated shortlist candidates against mood and exclusion rules.",
        )

    def _build_gamer_dna(
        self, response_model: type[TModel], exp: dict[str, Any], is_uk: bool
    ) -> AiGenerationResult[TModel]:
        backlog_ids = exp.get("expected_backlog_ids", [])
        next_id = backlog_ids[0] if backlog_ids else "a5e89d12-1923-4df4-8cf3-93fb7ca18801"
        wc_id = "c76933d4-3670-5cb4-b67e-c4d9a3532bd9"
        out = RawGamerDnaOutput(
            archetype_title="Дослідник світів" if is_uk else "The Systematic Archivist",
            archetype_tagline="Цінуєш глибокі світи та чесний геймплей."
            if is_uk
            else "High standards for completed runs, generous backlog curiosity.",
            dna_summary="Профіль показує фокус на атмосферних сюжетних та інді-тайтлах."
            if is_uk
            else "Library leans heavily toward high-craft RPGs and deliberate tactical design.",
            taste_traits=[
                TasteTrait(
                    label="Глибока атмосфера" if is_uk else "World Cohesion",
                    evidence="Високі оцінки улюблених ігор"
                    if is_uk
                    else "Top ratings concentrated in story-heavy titles",
                ),
                TasteTrait(
                    label="Вибірковість" if is_uk else "Completion Discipline",
                    evidence="Послідовне завершення обраних проєктів"
                    if is_uk
                    else "Clear distinction between active favorites and backlog",
                ),
            ],
            blind_spots=["Кооперативні стратегії" if is_uk else "Co-op simulation sandboxes"],
            backlog_verdict="У списку бажаного є ідеальний кандидат для старту."
            if is_uk
            else "Backlog holds high-fit titles waiting for a dedicated weekend slot.",
            next_play_pick=RawGameSuggestion(
                game_id=next_id,
                reason="Наступна логічна гра з твого беклогу."
                if is_uk
                else "Strongest fit sitting in Want to Play.",
            ),
            wildcard_pick=RawGameSuggestion(
                game_id=wc_id,
                reason="Свіжий контраст поза межами твоєї колекції."
                if is_uk
                else "Compact tactical contrast outside current collection.",
            ),
            reasoning=(
                "Оцінив співвідношення завершених ігор, найвищі оцінки та жанровий баланс для підбору рекомендацій."
                if is_uk
                else "Weighed completion rate, 9-10 favorite ratings, and genre distribution to select next_play and wildcard."
            ),
        )
        return AiGenerationResult(
            output=response_model.model_validate(out),
            model_used=self.primary_model,
            thought_summary="Analyzed library ratings and backlog priorities.",
        )

    def _build_game_verdict(
        self, response_model: type[TModel], exp: dict[str, Any], is_uk: bool
    ) -> AiGenerationResult[TModel]:
        score_range = exp.get("score_range")
        mid_score = (
            round((int(score_range[0]) + int(score_range[1])) / 2)
            if score_range is not None
            else None
        )
        out = RawGameVerdictOutput(
            headline="Гідний вибір із чітким характером та високою реграбельністю."
            if is_uk
            else "Focused standout whose pacing aligns directly with core genre strengths.",
            match_score=mid_score,
            match_label="Сильний збіг" if is_uk else "Calibrated fit",
            best_for=[
                "Поціновувачів глибокої атмосфери" if is_uk else "Players seeking tight design",
                "Вечірніх сесій з фокусом" if is_uk else "Focused solo progression",
            ],
            skip_if=[
                "Якщо шукаєш легку казуальну гру" if is_uk else "If you want low-friction co-op",
                "Якщо не любиш складних механік" if is_uk else "If slow pacing puts you off",
            ],
            library_parallels=(
                ["Перегукується з твоїми найвище оціненими іграми в колекції."]
                if exp.get("expect_parallels")
                else []
            ),
            similar_alternatives=[
                RawAlternativeGamePick(
                    game_id="b4728919-bb19-4501-8319-459812902341",
                    angle="Глибокий рольовий вибір" if is_uk else "Deep reactive systems",
                ),
                RawAlternativeGamePick(
                    game_id="28192039-5928-4712-ba29-819203948575",
                    angle="Сильна загадка і атмосфера" if is_uk else "Mystery-driven exploration",
                ),
            ],
            reasoning=(
                "Зіставив жанри цільової гри з оцінками бібліотеки та підібрав релевантні альтернативи."
                if is_uk
                else "Cross-referenced target game genres and pacing against user rating history and verified alternatives."
            ),
        )
        return AiGenerationResult(
            output=response_model.model_validate(out),
            model_used=self.primary_model,
            thought_summary="Evaluated target game fit and ranked alternatives.",
        )

    def _build_command(
        self, response_model: type[TModel], exp: dict[str, Any], is_uk: bool
    ) -> AiGenerationResult[TModel]:
        mode = exp.get("mode", "general")
        actions: list[RawAiAction] = []
        if "expected_theme" in exp:
            actions.append(
                RawAiAction(
                    type="set_theme",
                    theme=exp["expected_theme"],
                    label="Switch to dark mode",
                    auto_execute=True,
                )
            )
        if "expected_filter" in exp:
            ef = exp["expected_filter"]
            actions.append(
                RawAiAction(
                    type="filter_catalog",
                    genre=ef.get("genre"),
                    platform=ef.get("platform"),
                    sort_by=CatalogSortBy(ef["sort_by"]) if ef.get("sort_by") else None,
                    label="Filter PlayStation RPGs",
                    auto_execute=True,
                )
            )
        if "expected_game_id" in exp:
            actions.append(
                RawAiAction(
                    type="add_to_library",
                    game_id=exp["expected_game_id"],
                    status=PlayStatus.WANT_TO_PLAY,
                    label="Add Hades",
                    auto_execute=True,
                )
            )
        ref_ids = list(exp.get("shortlist_expected_any_ids", []))[:2]
        out = RawAiCommandOutput(
            reply="Ось коротка добірка інді-ігор на вечір."
            if is_uk
            else "Action evaluated and ready.",
            mode=mode,
            actions=actions,
            referenced_game_ids=ref_ids if mode == "discovery" else [],
            reasoning=(
                "Класифікував запит, підібрав ігри з короткого списку та зберіг безпеку змін."
                if is_uk
                else "Classified command intent, validated catalog filters/entities, and enforced mutation safety."
            ),
        )
        return AiGenerationResult(
            output=response_model.model_validate(out),
            model_used=self.primary_model,
            thought_summary="Verified intent classification and safety rules.",
        )
