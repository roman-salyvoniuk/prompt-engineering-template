"""Golden Dataset Benchmark Runner for GameLibrary Antigravity AI Flow.

Usage:
  cd backend; uv run python -m scripts.benchmark_ai --mode offline
  cd backend; uv run python -m scripts.benchmark_ai --mode live --judge
"""

import argparse
import json
import sys
import tempfile
import time
from dataclasses import asdict
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from app.models.ai import AiCommandRequest, GamerDnaRequest, GameVerdictRequest, VibeMatchRequest
from app.models.library import LibraryEntryInDb
from app.models.user import UserResponse
from app.repositories.game_repository import GameRepository
from app.repositories.library_repository import LibraryRepository
from app.services.ai_catalog_matcher import AiCatalogMatcher
from app.services.ai_service import AiService
from app.types.ai import AiClientProtocol
from app.types.library import PlayStatus
from app.utils.gemini_client import GeminiClient
from scripts.benchmark_evaluators import (
    CaseEvalResult,
    JudgeVerdict,
    evaluate_command_copilot,
    evaluate_game_verdict,
    evaluate_gamer_dna,
    evaluate_vibe_match,
    synthesize_suite_reasoning,
)
from scripts.benchmark_mocks import GoldenMockAiClient

GOLDEN_DATASET_PATH = Path(__file__).resolve().parent.parent / "benchmarks" / "golden_dataset.json"
DEFAULT_REPORT_PATH = Path(__file__).resolve().parent.parent / "benchmarks" / "latest_report.json"


def _load_dataset(path: Path) -> list[dict[str, Any]]:
    payload = json.loads(path.read_text(encoding="utf-8"))
    cases = payload.get("cases", [])
    assert isinstance(cases, list) and len(cases) > 0, "Golden dataset must contain cases."
    return cases


def _apply_judge_if_enabled(
    result: CaseEvalResult,
    *,
    case: dict[str, Any],
    output_json: str,
    judge_client: GeminiClient | None,
) -> CaseEvalResult:
    if judge_client is None:
        return result
    try:
        judged = judge_client.generate_structured(
            prompt=(
                f"GOLDEN CASE: {case['id']} ({case['title']})\n"
                f"EXPECTED: {json.dumps(case['expected'], ensure_ascii=False)}\n"
                f"ACTUAL OUTPUT:\n{output_json[:3500]}"
            ),
            system_instruction=(
                "You are an independent AI evaluation judge. Score 0-100 based on relevance, "
                "catalog grounding, constraint adherence, and post-generation reasoning clarity. "
                "Note: in gamer_dna cases, forbidden_wildcard_ids only constrains wildcard_pick, "
                "never next_play_pick."
            ),
            response_model=JudgeVerdict,
            temperature=0.2,
        )
        return CaseEvalResult(
            **{
                **asdict(result),
                "judge_score": judged.output.score,
                "judge_reasoning": judged.output.reasoning.strip(),
            }
        )
    except Exception as exc:
        return CaseEvalResult(
            **{**asdict(result), "judge_reasoning": f"Judge skipped ({type(exc).__name__})."}
        )


def _run_case(
    idx: int,
    case: dict[str, Any],
    *,
    lib_path: Path,
    lib_repo: LibraryRepository,
    game_repo: GameRepository,
    matcher: AiCatalogMatcher,
    service: AiService,
    judge_client: GeminiClient | None,
) -> CaseEvalResult:
    lib_path.write_text("[]", encoding="utf-8")
    user_id = f"bench-user-{idx}"
    lib_entries: list[LibraryEntryInDb] = []
    for item_idx, raw_entry in enumerate(case.get("library", [])):
        entry = LibraryEntryInDb(
            id=f"bench-entry-{idx}-{item_idx}",
            user_id=user_id,
            game_id=raw_entry["game_id"],
            status=PlayStatus(raw_entry["status"]),
            rating=raw_entry.get("rating"),
            notes=raw_entry.get("notes", ""),
            is_favorite=bool(raw_entry.get("is_favorite", False)),
        )
        lib_repo.create(entry)
        lib_entries.append(entry)

    inp = case["input"]
    user = (
        UserResponse(
            id=user_id,
            username=inp.get("username", "BenchPlayer"),
            email=f"{user_id}@example.com",
            created_at=datetime.now(UTC),
        )
        if lib_entries
        else None
    )

    flow = case["flow"]
    exp = case.get("expected", {})
    shortlist_expected = set(exp.get("shortlist_expected_any_ids", []))
    retrieval_recall: float | None = None
    retrieval_ms: float | None = None

    if flow in ("vibe_match", "command_copilot") and shortlist_expected:
        query_str = inp.get("prompt") or inp.get("query", "")
        limit_val = 90 if flow == "vibe_match" else 50
        exclude = {e.game_id for e in lib_entries} if inp.get("exclude_library") else set()
        r0 = time.perf_counter()
        shortlisted = matcher.shortlist_for_prompt(
            query_str, platform=inp.get("platform"), exclude_ids=exclude, limit=limit_val
        )
        retrieval_ms = (time.perf_counter() - r0) * 1000
        hits = len({g.id for g in shortlisted} & shortlist_expected)
        retrieval_recall = hits / len(shortlist_expected)

    t0 = time.perf_counter()
    try:
        if flow == "vibe_match":
            vibe_resp = service.vibe_match(VibeMatchRequest.model_validate(inp), user)
            eval_res = evaluate_vibe_match(
                case,
                vibe_resp,
                game_repo=game_repo,
                latency_ms=(time.perf_counter() - t0) * 1000,
                retrieval_recall=retrieval_recall,
                retrieval_ms=retrieval_ms,
            )
            out_json = vibe_resp.model_dump_json()
        elif flow == "gamer_dna":
            assert user is not None
            dna_resp = service.gamer_dna(
                GamerDnaRequest(
                    tone=inp.get("tone", "editorial"), language=inp.get("language", "auto")
                ),
                user,
            )
            eval_res = evaluate_gamer_dna(
                case, dna_resp, game_repo=game_repo, latency_ms=(time.perf_counter() - t0) * 1000
            )
            out_json = dna_resp.model_dump_json()
        elif flow == "game_verdict":
            gv_resp = service.game_verdict(
                inp["game_id"], GameVerdictRequest(language=inp.get("language", "auto")), user
            )
            eval_res = evaluate_game_verdict(
                case, gv_resp, game_repo=game_repo, latency_ms=(time.perf_counter() - t0) * 1000
            )
            out_json = gv_resp.model_dump_json()
        else:
            cmd_resp = service.run_command(AiCommandRequest.model_validate(inp), user)
            eval_res = evaluate_command_copilot(
                case,
                cmd_resp,
                game_repo=game_repo,
                latency_ms=(time.perf_counter() - t0) * 1000,
                retrieval_recall=retrieval_recall,
                retrieval_ms=retrieval_ms,
            )
            out_json = cmd_resp.model_dump_json()
    except Exception as exc:
        detail = getattr(exc, "detail", None) or str(exc)
        return CaseEvalResult(
            case_id=case["id"],
            flow=flow,
            title=case["title"],
            passed=False,
            score=0,
            latency_ms=round((time.perf_counter() - t0) * 1000, 2),
            retrieval_recall=retrieval_recall,
            retrieval_ms=round(retrieval_ms, 2) if retrieval_ms is not None else None,
            grounding_ok=False,
            reasoning_present=False,
            checks={"execution_succeeded": False},
            evaluation_reasoning=f"Live execution failed ({type(exc).__name__}): {detail}",
        )

    return _apply_judge_if_enabled(
        eval_res, case=case, output_json=out_json, judge_client=judge_client
    )


def run_benchmark(
    *,
    mode: str,
    dataset_path: Path,
    output_path: Path,
    use_judge: bool,
    delay_seconds: float = 0.0,
) -> int:
    cases = _load_dataset(dataset_path)
    source_games = Path(__file__).resolve().parent.parent / "data" / "games.json"

    with tempfile.TemporaryDirectory(prefix="gamelibrary_bench_") as tmp_dir:
        lib_path = Path(tmp_dir) / "libraries.json"
        lib_path.write_text("[]", encoding="utf-8")
        game_repo = GameRepository(source_games)
        lib_repo = LibraryRepository(lib_path)
        matcher = AiCatalogMatcher(game_repo)

        ai_client: AiClientProtocol
        mock_client: GoldenMockAiClient | None = None
        if mode == "live":
            ai_client = GeminiClient.from_env()
        else:
            mock_client = GoldenMockAiClient()
            ai_client = mock_client

        judge_client = GeminiClient.from_env() if (use_judge and mode == "live") else None
        service = AiService(
            ai_client=ai_client,
            game_repo=game_repo,
            library_repo=lib_repo,
            catalog_matcher=matcher,
        )

        results: list[CaseEvalResult] = []
        for idx, case in enumerate(cases):
            if mock_client is not None:
                mock_client.active_case = case
            results.append(
                _run_case(
                    idx,
                    case,
                    lib_path=lib_path,
                    lib_repo=lib_repo,
                    game_repo=game_repo,
                    matcher=matcher,
                    service=service,
                    judge_client=judge_client,
                )
            )
            if mode == "live" and delay_seconds > 0 and idx < len(cases) - 1:
                time.sleep(delay_seconds)

    suite_reasoning = synthesize_suite_reasoning(results, mode=mode)
    mean_score = round(sum(r.score for r in results) / len(results), 1) if results else 0.0
    passed_count = sum(1 for r in results if r.passed)

    report = {
        "generated_at": datetime.now(UTC).isoformat(),
        "mode": mode,
        "total_cases": len(results),
        "passed_cases": passed_count,
        "mean_score": mean_score,
        "suite_reasoning": suite_reasoning,
        "results": [asdict(r) for r in results],
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    print(f"\n=== ANTIGRAVITY AI FLOW BENCHMARK ({mode.upper()}) ===")
    for r in results:
        status_tag = "PASS" if r.passed else "FAIL"
        recall_str = f" | recall={r.retrieval_recall:.0%}" if r.retrieval_recall is not None else ""
        print(
            f"[{status_tag}] {r.case_id:<7} ({r.flow:<15}) score={r.score:>3}/100 "
            f"| {r.latency_ms:>5.1f}ms{recall_str}"
        )
        print(f"       Reasoning: {r.evaluation_reasoning}")
    print(f"\nSummary: {suite_reasoning}")
    print(f"Report saved to: {output_path}")
    return 0 if passed_count == len(results) else 1


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Run GameLibrary AI Flow Golden Dataset benchmarks."
    )
    parser.add_argument("--mode", choices=("offline", "live"), default="offline")
    parser.add_argument("--dataset", type=Path, default=GOLDEN_DATASET_PATH)
    parser.add_argument("--output", type=Path, default=DEFAULT_REPORT_PATH)
    parser.add_argument(
        "--judge",
        action=argparse.BooleanOptionalAction,
        default=None,
        help="Run post-evaluation Gemini Judge reasoning (defaults to enabled in live mode).",
    )
    parser.add_argument(
        "--delay",
        type=float,
        default=None,
        help="Inter-case pause in seconds during live runs (defaults to 4.0s live, 0s offline).",
    )
    args = parser.parse_args()
    use_judge = (args.mode == "live") if args.judge is None else bool(args.judge)
    delay_seconds = (
        (4.0 if args.mode == "live" else 0.0) if args.delay is None else float(args.delay)
    )
    sys.exit(
        run_benchmark(
            mode=args.mode,
            dataset_path=args.dataset,
            output_path=args.output,
            use_judge=use_judge,
            delay_seconds=delay_seconds,
        )
    )


if __name__ == "__main__":
    main()
