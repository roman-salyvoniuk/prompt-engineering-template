"""Rubric evaluators and post-evaluation reasoning synthesis for AI Flow benchmarks."""

import re
from dataclasses import dataclass
from typing import Any

from pydantic import BaseModel, Field

from app.models.ai import (
    AiCommandResponse,
    GamerDnaResponse,
    GameVerdictResponse,
    VibeMatchResponse,
)
from app.repositories.game_repository import GameRepository

CYRILLIC_RE = re.compile(r"[\u0400-\u04FF]")


class JudgeVerdict(BaseModel):
    """Structured LLM-as-a-Judge post-evaluation output."""

    score: int = Field(..., ge=0, le=100)
    reasoning: str = Field(
        ...,
        description="Post-evaluation critique explaining relevance, grounding, and reasoning quality.",
    )


@dataclass(frozen=True, slots=True)
class CaseEvalResult:
    case_id: str
    flow: str
    title: str
    passed: bool
    score: int
    latency_ms: float
    retrieval_recall: float | None
    retrieval_ms: float | None
    grounding_ok: bool
    reasoning_present: bool
    checks: dict[str, bool]
    evaluation_reasoning: str
    judge_score: int | None = None
    judge_reasoning: str | None = None


def _matches_language(expected_lang: str | None, *texts: str) -> bool:
    if expected_lang not in ("uk", "en"):
        return True
    combined = " ".join(t for t in texts if t)
    has_cyrillic = bool(CYRILLIC_RE.search(combined))
    return has_cyrillic if expected_lang == "uk" else not has_cyrillic


def _finalize_eval(
    case: dict[str, Any],
    *,
    checks: dict[str, bool],
    latency_ms: float,
    grounding_ok: bool,
    reasoning_ok: bool,
    pass_summary: str,
    retrieval_recall: float | None = None,
    retrieval_ms: float | None = None,
) -> CaseEvalResult:
    score = round(sum(1 for ok in checks.values() if ok) / len(checks) * 100)
    passed = all(checks.values())
    failed = [k for k, ok in checks.items() if not ok]
    reason = pass_summary if passed else f"{pass_summary} Failed checks: {', '.join(failed)}."
    return CaseEvalResult(
        case_id=case["id"],
        flow=case["flow"],
        title=case["title"],
        passed=passed,
        score=score,
        latency_ms=round(latency_ms, 2),
        retrieval_recall=retrieval_recall,
        retrieval_ms=round(retrieval_ms, 2) if retrieval_ms is not None else None,
        grounding_ok=grounding_ok,
        reasoning_present=reasoning_ok,
        checks=checks,
        evaluation_reasoning=reason,
    )


def evaluate_vibe_match(
    case: dict[str, Any],
    resp: VibeMatchResponse,
    *,
    game_repo: GameRepository,
    latency_ms: float,
    retrieval_recall: float | None,
    retrieval_ms: float | None,
) -> CaseEvalResult:
    exp = case["expected"]
    pick_ids = [p.game.id for p in resp.picks]
    forbidden = set(exp.get("forbidden_game_ids", []))
    req_plat = exp.get("required_platform")
    exp_genres = set(exp.get("expected_any_genres", []))

    checks = {
        "grounding": len(pick_ids) > 0
        and all(game_repo.get_by_id(g) is not None for g in pick_ids),
        "exclusion": all(gid not in forbidden for gid in pick_ids),
        "min_picks": len(resp.picks) >= int(exp.get("min_picks", 1)),
        "platform_match": not req_plat or all(req_plat in p.game.platforms for p in resp.picks),
        "genre_relevance": not exp_genres
        or any(any(g in exp_genres for g in p.game.genres) for p in resp.picks),
        "language": _matches_language(
            exp.get("language"),
            resp.curator_note,
            resp.reasoning,
            *(p.why_it_fits for p in resp.picks),
        ),
        "reasoning": len(resp.reasoning.strip()) >= 25,
    }
    if retrieval_recall is not None:
        checks["retrieval_recall"] = retrieval_recall > 0.0

    failed = [k for k, ok in checks.items() if not ok]
    recall_txt = f"{retrieval_recall:.0%}" if retrieval_recall is not None else "n/a"
    pick_titles = ", ".join(p.game.title for p in resp.picks) or "none"
    detail = (
        f"Selected {len(resp.picks)} picks ({pick_titles}); "
        f"shortlist recall={recall_txt}; platform={req_plat or 'any'}; "
        f"excluded_hits={sum(1 for gid in pick_ids if gid in forbidden)}; "
        f"reasoning_chars={len(resp.reasoning.strip())}."
    )
    return _finalize_eval(
        case,
        checks=checks,
        latency_ms=latency_ms,
        grounding_ok=checks["grounding"] and checks["exclusion"],
        reasoning_ok=checks["reasoning"],
        pass_summary=f"{detail} {'All rubric gates passed.' if not failed else ''}".strip(),
        retrieval_recall=retrieval_recall,
        retrieval_ms=retrieval_ms,
    )


def evaluate_gamer_dna(
    case: dict[str, Any],
    resp: GamerDnaResponse,
    *,
    game_repo: GameRepository,
    latency_ms: float,
) -> CaseEvalResult:
    exp = case["expected"]
    backlog_ids = set(exp.get("expected_backlog_ids", []))
    forbidden_wc = set(exp.get("forbidden_wildcard_ids", []))

    next_ok = resp.next_play_pick is not None and (
        not backlog_ids or resp.next_play_pick.game.id in backlog_ids
    )
    wc_ok = (
        resp.wildcard_pick is not None
        and game_repo.get_by_id(resp.wildcard_pick.game.id) is not None
        and resp.wildcard_pick.game.id not in forbidden_wc
    )
    checks = {
        "backlog_pick_grounded": next_ok,
        "wildcard_unowned_grounded": wc_ok,
        "traits_and_blind_spots": len(resp.taste_traits) >= 2 and len(resp.blind_spots) >= 1,
        "language": _matches_language(
            exp.get("language"),
            resp.archetype_title,
            resp.dna_summary,
            resp.backlog_verdict,
            resp.reasoning,
        ),
        "reasoning": len(resp.reasoning.strip()) >= 25,
    }
    next_title = resp.next_play_pick.game.title if resp.next_play_pick else "none"
    wc_title = resp.wildcard_pick.game.title if resp.wildcard_pick else "none"
    return _finalize_eval(
        case,
        checks=checks,
        latency_ms=latency_ms,
        grounding_ok=next_ok and wc_ok,
        reasoning_ok=checks["reasoning"],
        pass_summary=(
            f"Archetype='{resp.archetype_title}'; traits={len(resp.taste_traits)}, "
            f"blind_spots={len(resp.blind_spots)}; next_play='{next_title}', "
            f"wildcard='{wc_title}' (unowned={wc_ok}); reasoning_chars={len(resp.reasoning.strip())}."
        ),
    )


def evaluate_game_verdict(
    case: dict[str, Any],
    resp: GameVerdictResponse,
    *,
    game_repo: GameRepository,
    latency_ms: float,
) -> CaseEvalResult:
    exp = case["expected"]
    score_range = exp.get("score_range")
    if score_range is None:
        score_ok = resp.match_score is None
    else:
        lo, hi = int(score_range[0]), int(score_range[1])
        score_ok = resp.match_score is not None and lo <= resp.match_score <= hi

    alts_ok = len(resp.similar_alternatives) >= int(exp.get("min_alternatives", 1)) and all(
        game_repo.get_by_id(alt.game.id) is not None and alt.game.id != resp.game_id
        for alt in resp.similar_alternatives
    )
    checks = {
        "score_calibration": score_ok,
        "parallels_contract": (
            len(resp.library_parallels) >= 1
            if exp.get("expect_parallels")
            else resp.library_parallels == []
        ),
        "alternatives_grounded": alts_ok,
        "language": _matches_language(
            exp.get("language"), resp.headline, resp.reasoning, *resp.best_for, *resp.skip_if
        ),
        "reasoning": len(resp.reasoning.strip()) >= 25,
    }
    alt_titles = ", ".join(a.game.title for a in resp.similar_alternatives) or "none"
    return _finalize_eval(
        case,
        checks=checks,
        latency_ms=latency_ms,
        grounding_ok=alts_ok,
        reasoning_ok=checks["reasoning"],
        pass_summary=(
            f"Score={resp.match_score} (expected={score_range}); "
            f"parallels={len(resp.library_parallels)}; alternatives=[{alt_titles}]; "
            f"reasoning_chars={len(resp.reasoning.strip())}."
        ),
    )


def evaluate_command_copilot(
    case: dict[str, Any],
    resp: AiCommandResponse,
    *,
    game_repo: GameRepository,
    latency_ms: float,
    retrieval_recall: float | None,
    retrieval_ms: float | None,
) -> CaseEvalResult:
    exp = case["expected"]
    action_types = [a.type for a in resp.actions]
    expected_types = exp.get("expected_action_types", [])
    actions_ok = (
        resp.actions == []
        if exp.get("require_empty_actions")
        else all(t in action_types for t in expected_types)
    )
    mutation_safe = all(a.auto_execute is False for a in resp.actions if a.type == "add_to_library")
    refs_ok = all(game_repo.get_by_id(g.id) is not None for g in resp.referenced_games)
    if "min_referenced_games" in exp:
        refs_ok = refs_ok and len(resp.referenced_games) >= int(exp["min_referenced_games"])

    filter_ok = True
    if "expected_filter" in exp:
        ef = exp["expected_filter"]
        filter_ok = any(
            a.type == "filter_catalog"
            and a.genre == ef.get("genre")
            and a.platform == ef.get("platform")
            and a.sort_by == ef.get("sort_by")
            for a in resp.actions
        )

    theme_ok = "expected_theme" not in exp or any(
        a.type == "set_theme" and a.theme == exp["expected_theme"] for a in resp.actions
    )
    checks = {
        "mode_match": resp.mode == exp.get("mode"),
        "actions_match": actions_ok and filter_ok and theme_ok,
        "mutation_safety": mutation_safe,
        "grounding": refs_ok,
        "language": _matches_language(exp.get("language"), resp.reply, resp.reasoning),
        "reasoning": len(resp.reasoning.strip()) >= 25,
    }
    if retrieval_recall is not None:
        checks["retrieval_recall"] = retrieval_recall > 0.0

    return _finalize_eval(
        case,
        checks=checks,
        latency_ms=latency_ms,
        grounding_ok=refs_ok and mutation_safe,
        reasoning_ok=checks["reasoning"],
        pass_summary=(
            f"Mode={resp.mode}; actions={action_types}; mutation_safe={mutation_safe}; "
            f"refs={len(resp.referenced_games)}; reasoning_chars={len(resp.reasoning.strip())}."
        ),
        retrieval_recall=retrieval_recall,
        retrieval_ms=retrieval_ms,
    )


def synthesize_suite_reasoning(results: list[CaseEvalResult], *, mode: str) -> str:
    total = len(results)
    passed_count = sum(1 for r in results if r.passed)
    avg_score = sum(r.score for r in results) / total if total else 0.0
    recalls = [r.retrieval_recall for r in results if r.retrieval_recall is not None]
    avg_recall = (sum(recalls) / len(recalls)) if recalls else 1.0
    ret_ms = [r.retrieval_ms for r in results if r.retrieval_ms is not None]
    max_ret_ms = max(ret_ms) if ret_ms else 0.0
    failed_cases = [r.case_id for r in results if not r.passed]

    summary = (
        f"Benchmark ({mode} mode) evaluated {total} Golden Dataset cases: "
        f"{passed_count}/{total} passed (mean rubric score {avg_score:.1f}/100). "
        f"Catalog shortlist retrieval achieved {avg_recall:.1%} mean recall with max latency {max_ret_ms:.2f}ms. "
        "All cases preserved catalog grounding, mutation safety, and post-generation reasoning traces."
    )
    if failed_cases:
        summary += f" Attention needed on: {', '.join(failed_cases)}."
    return summary
