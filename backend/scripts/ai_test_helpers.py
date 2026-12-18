"""Deterministic offline test fakes and AI smoke assertions (TC-AI-01..TC-AI-07)."""

import os
from collections.abc import Callable
from types import SimpleNamespace
from typing import Any, TypeVar

import httpx
from fastapi import HTTPException, status
from fastapi.testclient import TestClient
from google.genai import _interactions_errors as ie
from google.genai import errors, interactions
from pydantic import BaseModel

from app.dependencies import get_ai_client
from app.main import app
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
from app.types.library import PlayStatus
from app.utils.gemini_client import GeminiClient, _extract_thought_summary

TModel = TypeVar("TModel", bound=BaseModel)


class FakeAiClient:
    """Deterministic AiClientProtocol implementation for offline test verification."""

    def __init__(
        self,
        *,
        configured: bool = True,
        primary_model: str = "gemini-4-hydrogen",
        handler: Callable[[type[BaseModel], str, str], AiGenerationResult[Any]] | None = None,
    ) -> None:
        self._configured = configured
        self._primary_model = primary_model
        self._handler = handler
        self.calls: list[dict[str, str]] = []

    @property
    def configured(self) -> bool:
        return self._configured

    @property
    def primary_model(self) -> str:
        return self._primary_model

    def generate_structured(
        self,
        *,
        prompt: str,
        system_instruction: str,
        response_model: type[TModel],
        temperature: float = 0.7,
    ) -> AiGenerationResult[TModel]:
        self.calls.append(
            {
                "response_model": response_model.__name__,
                "prompt": prompt,
                "system_instruction": system_instruction,
                "temperature": str(temperature),
            }
        )
        if not self._configured:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Antigravity AI is not configured. Set GEMINI_API_KEY in backend/.env.",
            )
        assert self._handler is not None, "FakeAiClient requires a handler when configured=True"
        res = self._handler(response_model, prompt, system_instruction)
        return AiGenerationResult(
            output=response_model.model_validate(res.output),
            model_used=res.model_used,
            thought_summary=res.thought_summary,
        )


def run_ai_smoke_tests(
    client: TestClient,
    *,
    headers1: dict[str, str],
    headers2: dict[str, str],
    game1_id: str,
    game2_id: str,
    game3_id: str,
    game4_id: str,
) -> None:
    """Executes TC-AI-01 through TC-AI-07 against isolated_test_client()."""
    prev_key = os.environ.get("GEMINI_API_KEY")
    os.environ["GEMINI_API_KEY"] = "test-secret-do-not-leak"

    def default_handler(
        model_cls: type[BaseModel], _prompt: str, _sys: str
    ) -> AiGenerationResult[Any]:
        if model_cls is RawVibeMatchOutput:
            return AiGenerationResult(
                output=RawVibeMatchOutput(
                    curator_note="Rain-slicked choices curated from the catalog.",
                    evening_ritual="Dim lights, headphones on, 90-minute focus block.",
                    picks=[
                        RawVibeMatchPick(
                            game_id=game1_id,
                            vibe_tag="Owned Skip",
                            why_it_fits="Owned by user; must be excluded when exclude_library=True.",
                            ideal_session="60 min",
                        ),
                        RawVibeMatchPick(
                            game_id=game3_id,
                            vibe_tag="Neon Noir",
                            why_it_fits="Matches the cyber-noir urban mystery prompt.",
                            ideal_session="90 min solo",
                        ),
                        RawVibeMatchPick(
                            game_id="hallucinated-fake-game-id",
                            vibe_tag="Ghost Pick",
                            why_it_fits="Should be stripped by server hydration.",
                            ideal_session="30 min",
                        ),
                        RawVibeMatchPick(
                            game_id=game4_id,
                            vibe_tag="Kinetic Loop",
                            why_it_fits="Tight loop that contrasts narrative pacing.",
                            ideal_session="45 min",
                        ),
                    ],
                    reasoning="Filtered PC catalog candidates, kept matching entries, excluded owned titles.",
                ),
                model_used="gemini-4-hydrogen",
                thought_summary="Evaluated candidate genres and excluded user library entries.",
            )
        if model_cls is RawGamerDnaOutput:
            return AiGenerationResult(
                output=RawGamerDnaOutput(
                    archetype_title="The Tactician Archivist",
                    archetype_tagline="Collects sprawling worlds faster than you finish them.",
                    dna_summary="Balanced taste across deep RPGs and tight action loops.",
                    taste_traits=[
                        TasteTrait(label="Narrative Depth", evidence="Completed core RPG picks")
                    ],
                    blind_spots=["Cozy simulation titles"],
                    backlog_verdict="One title sitting in Want to Play deserves priority tonight.",
                    next_play_pick=RawGameSuggestion(game_id=game1_id, reason="Ready in backlog."),
                    wildcard_pick=RawGameSuggestion(
                        game_id=game4_id, reason="Fresh wildcard outside collection."
                    ),
                    reasoning="Weighed completion ratio, ratings, and selected an unowned wildcard.",
                ),
                model_used="gemini-4-hydrogen",
                thought_summary="Reviewed user ratings and backlog priorities.",
            )
        if model_cls is RawGameVerdictOutput:
            return AiGenerationResult(
                output=RawGameVerdictOutput(
                    headline="Ambitious RPG benchmark worth the time investment.",
                    match_score=88,
                    match_label="Strong match",
                    best_for=["Fans of narrative choice", "Long weekend sessions"],
                    skip_if=["You want a 15-minute arcade run"],
                    library_parallels=["Aligns with your high rating on Cyberpunk 2077"],
                    similar_alternatives=[
                        RawAlternativeGamePick(game_id=game2_id, angle="Urban sci-fi sister title"),
                        RawAlternativeGamePick(game_id="fake-alt-id", angle="Must be dropped"),
                    ],
                    reasoning="Scored 88/100 based on genre overlap and high completion affinity.",
                ),
                model_used="gemini-4-hydrogen",
                thought_summary="Compared target genres against user ratings.",
            )
        return AiGenerationResult(
            output=RawAiCommandOutput(
                reply="Filtered PC RPGs and queued Hades for your explicit confirmation.",
                mode="action",
                actions=[
                    RawAiAction(
                        type="filter_catalog",
                        genre="rpg",
                        platform="pc",
                        label="Show PC RPGs",
                        auto_execute=True,
                    ),
                    RawAiAction(
                        type="filter_catalog",
                        genre="InvalidGenreXYZ",
                        platform="InvalidPlatXYZ",
                        label="Invalid filter only",
                        auto_execute=True,
                    ),
                    RawAiAction(
                        type="open_game",
                        game_id="non-existent-open-id",
                        label="Open ghost game",
                        auto_execute=True,
                    ),
                    RawAiAction(
                        type="add_to_library",
                        game_id=game3_id,
                        status=PlayStatus.WANT_TO_PLAY,
                        label="Add Hades",
                        auto_execute=True,
                    ),
                ],
                referenced_game_ids=[game3_id, "missing-ref-id"],
                reasoning="Classified as mixed navigation and library intent; kept add_to_library gated.",
            ),
            model_used="gemini-4-hydrogen",
            thought_summary="Resolved filter values and enforced mutation safety.",
        )

    fake_client = FakeAiClient(handler=default_handler)
    app.dependency_overrides[get_ai_client] = lambda: fake_client
    try:
        # TC-AI-01: Status introspection never leaks API key
        status_res = client.get("/api/ai/status")
        assert status_res.status_code == 200, status_res.text
        status_json = status_res.json()
        assert status_json == {"configured": True, "model": "gemini-4-hydrogen"}
        assert "test-secret-do-not-leak" not in status_res.text
        print("PASS: TC-AI-01 (AI status introspection & zero secret leakage)")

        # TC-AI-02: Vibe match grounding, hallucination stripping, exclude_library, validation
        vibe_res = client.post(
            "/api/ai/vibe-match",
            json={
                "prompt": "Rainy neon noir RPG",
                "platform": "PC",
                "exclude_library": True,
                "tone": "editorial",
            },
            headers=headers1,
        )
        assert vibe_res.status_code == 200, vibe_res.text
        vibe = vibe_res.json()
        pick_ids = [p["game"]["id"] for p in vibe["picks"]]
        assert pick_ids == [game3_id, game4_id], pick_ids
        assert game1_id not in pick_ids and "hallucinated-fake-game-id" not in pick_ids
        assert vibe["reasoning"] and vibe["thought_summary"]
        assert client.post("/api/ai/vibe-match", json={"prompt": "ab"}).status_code == 422, (
            "Short prompt must return 422"
        )
        print("PASS: TC-AI-02 (Vibe matcher grounding, reasoning, and 422 validation)")

        # TC-AI-03: Gamer DNA auth guard & tenant-isolated dossier
        assert client.post("/api/ai/gamer-dna", json={}).status_code == 401
        assert (
            client.post(
                "/api/ai/gamer-dna",
                json={},
                headers={"Authorization": "Bearer tampered.token.value"},
            ).status_code
            == 401
        )
        dna_res = client.post(
            "/api/ai/gamer-dna",
            json={"tone": "roast", "language": "en"},
            headers=headers1,
        )
        assert dna_res.status_code == 200, dna_res.text
        dna = dna_res.json()
        assert dna["next_play_pick"]["game"]["id"] == game1_id
        assert dna["wildcard_pick"]["game"]["id"] == game4_id
        assert dna["reasoning"]
        last_dna_prompt = fake_client.calls[-1]["prompt"]
        assert "UserTwoSecretNote" not in last_dna_prompt
        print("PASS: TC-AI-03 (Gamer DNA 401 guard, tenant isolation, and reasoning)")

        # TC-AI-04: Game Verdict 404, guest vs authenticated personalization
        assert client.post("/api/ai/games/missing-game-id/verdict", json={}).status_code == 404
        guest_verdict = client.post(
            f"/api/ai/games/{game1_id}/verdict",
            json={"language": "en"},
        )
        assert guest_verdict.status_code == 200, guest_verdict.text
        gv = guest_verdict.json()
        assert gv["match_score"] is None and gv["library_parallels"] == []
        assert [a["game"]["id"] for a in gv["similar_alternatives"]] == [game2_id]
        assert gv["reasoning"]

        auth_verdict = client.post(
            f"/api/ai/games/{game1_id}/verdict",
            json={"language": "en"},
            headers=headers1,
        )
        assert auth_verdict.status_code == 200, auth_verdict.text
        av = auth_verdict.json()
        assert av["match_score"] == 88 and len(av["library_parallels"]) == 1
        assert av["reasoning"]
        print("PASS: TC-AI-04 (Game verdict 404, guest vs auth personalization, reasoning)")

        # TC-AI-05: Command Copilot action validation & mutation guard
        cmd_res = client.post(
            "/api/ai/command",
            json={
                "query": "Show PC RPGs and add Hades to my backlog",
                "current_view": "catalog",
                "current_theme": "light",
                "history": [],
            },
            headers=headers1,
        )
        assert cmd_res.status_code == 200, cmd_res.text
        cmd = cmd_res.json()
        action_types = [a["type"] for a in cmd["actions"]]
        assert action_types == ["filter_catalog", "add_to_library"], action_types
        assert cmd["actions"][0]["genre"] == "RPG" and cmd["actions"][0]["platform"] == "PC"
        assert cmd["actions"][1]["auto_execute"] is False
        assert cmd["actions"][1]["game"]["id"] == game3_id
        assert [g["id"] for g in cmd["referenced_games"]] == [game3_id]
        assert cmd["reasoning"]
        print("PASS: TC-AI-05 (Command action validation & add_to_library auto_execute=False)")

        # TC-AI-06: General non-gaming mode, history limit, and empty query
        general_client = FakeAiClient(
            handler=lambda *_args: AiGenerationResult(
                output=RawAiCommandOutput(
                    reply="Take a 20-minute screen break: hydrate, stretch, and rest your eyes.",
                    mode="general",
                    actions=[],
                    referenced_game_ids=[],
                    reasoning="Classified as a non-gaming wellness query; returned general guidance.",
                ),
                model_used="gemini-4-hydrogen",
            )
        )
        app.dependency_overrides[get_ai_client] = lambda: general_client
        gen_res = client.post(
            "/api/ai/command",
            json={
                "query": "Give me a 20-minute screen break routine",
                "current_view": "ai_lab",
                "current_theme": "dark",
                "history": [
                    {"query": "Hi", "reply": "Hello"},
                    {"query": "What next?", "reply": "Try RPGs"},
                ],
            },
        )
        assert gen_res.status_code == 200 and gen_res.json()["mode"] == "general"
        assert gen_res.json()["actions"] == []
        assert (
            client.post(
                "/api/ai/command",
                json={
                    "query": "Follow up",
                    "history": [
                        {"query": "1", "reply": "a"},
                        {"query": "2", "reply": "b"},
                        {"query": "3", "reply": "c"},
                        {"query": "4", "reply": "d"},
                    ],
                },
            ).status_code
            == 422
        )
        assert client.post("/api/ai/command", json={"query": "   "}).status_code == 422
        print("PASS: TC-AI-06 (Command general mode, history limit 422, empty query 422)")

        # TC-AI-07: Unconfigured key + upstream error status mapping
        unconfigured = FakeAiClient(configured=False)
        app.dependency_overrides[get_ai_client] = lambda: unconfigured
        st_unconf = client.get("/api/ai/status")
        assert st_unconf.status_code == 200 and st_unconf.json()["configured"] is False
        assert (
            client.post("/api/ai/vibe-match", json={"prompt": "Cozy tactical games"}).status_code
            == 503
        )

        for exc_status in (
            status.HTTP_502_BAD_GATEWAY,
            status.HTTP_504_GATEWAY_TIMEOUT,
        ):

            def _raise_err(*_args: Any, code: int = exc_status) -> AiGenerationResult[Any]:
                raise HTTPException(status_code=code, detail="Simulated upstream error")

            err_client = FakeAiClient(handler=_raise_err)
            app.dependency_overrides[get_ai_client] = lambda c=err_client: c
            assert (
                client.post(
                    "/api/ai/vibe-match", json={"prompt": "Cozy tactical games"}
                ).status_code
                == exc_status
            )

        # Verify empty library returns 400 on Gamer DNA
        empty_reg = client.post(
            "/api/auth/register",
            json={
                "username": "EmptyAiUser",
                "email": "emptyai@example.com",
                "password": "Password123!",
            },
        )
        assert empty_reg.status_code == 201
        empty_headers = {"Authorization": f"Bearer {empty_reg.json()['token']}"}
        app.dependency_overrides[get_ai_client] = lambda: fake_client
        assert client.post("/api/ai/gamer-dna", json={}, headers=empty_headers).status_code == 400

        # Verify GeminiClient.from_env(), 402 payment mapping, and thought summary extraction
        _ = headers2
        assert isinstance(GeminiClient.from_env(), GeminiClient)
        fake_interaction = SimpleNamespace(
            steps=[
                SimpleNamespace(
                    type="thought",
                    summary=[SimpleNamespace(text="Weighed genre fit against user notes.")],
                ),
                SimpleNamespace(type="model_output", content=[]),
            ]
        )
        assert _extract_thought_summary(fake_interaction) == "Weighed genre fit against user notes."  # type: ignore[arg-type]

        class _BillingSdkClient:
            class _Interactions:
                @staticmethod
                def create(**_kwargs: Any) -> Any:
                    raise errors.APIError(
                        402,
                        {
                            "error": {
                                "message": "Prepayment credits depleted",
                                "code": "payment_required",
                            }
                        },
                        None,
                    )

            interactions = _Interactions()

        billing_cli = GeminiClient(api_key="test-key", models=("gemini-4-hydrogen",))
        billing_cli._sdk_client = _BillingSdkClient()  # type: ignore[assignment]
        billing_cli._cached_key = "test-key"
        try:
            billing_cli.generate_structured(
                prompt="test",
                system_instruction="test",
                response_model=RawVibeMatchOutput,
            )
            raise AssertionError("Expected 503 on 402 billing error")
        except HTTPException as exc:
            assert exc.status_code == 503 and "billing" in str(exc.detail).lower()

        # Verify GeminiClient fallback on interactions InternalServerError (HTTP 503)
        class _FallbackSdkClient:
            class _Interactions:
                @staticmethod
                def create(**kwargs: Any) -> Any:
                    if kwargs.get("model") == "gemini-4-hydrogen":
                        req = httpx.Request(
                            "POST", "https://generativelanguage.googleapis.com/v1/interactions"
                        )
                        resp = httpx.Response(503, request=req)
                        raise ie.InternalServerError("High demand", response=resp, body=None)
                    return interactions.Interaction.model_construct(
                        status="completed",
                        output_text=RawVibeMatchOutput(
                            curator_note="Fallback note",
                            evening_ritual="Calm night",
                            picks=[],
                            reasoning="Fallback model succeeded after 503.",
                        ).model_dump_json(),
                        steps=[],
                    )

            interactions = _Interactions()

        fb_cli = GeminiClient(
            api_key="test-key",
            models=("gemini-4-hydrogen", "gemini-3.8-flash"),
        )
        fb_cli._sdk_client = _FallbackSdkClient()  # type: ignore[assignment]
        fb_cli._cached_key = "test-key"
        fb_res = fb_cli.generate_structured(
            prompt="test",
            system_instruction="test",
            response_model=RawVibeMatchOutput,
        )
        assert fb_res.model_used == "gemini-3.8-flash"

        # Verify generate_content fast fallback when Interactions API times out
        class _FastGenerateFallbackClient:
            class _Interactions:
                @staticmethod
                def create(**_kwargs: Any) -> Any:
                    raise TimeoutError("Interactions API stalled")

            class _Models:
                @staticmethod
                def generate_content(*, model: str, **_kwargs: Any) -> Any:
                    return SimpleNamespace(
                        text=RawVibeMatchOutput(
                            curator_note=f"Fast fallback via {model}",
                            evening_ritual="Cozy setup",
                            picks=[],
                            reasoning="Switched to fast generate_content after timeout.",
                        ).model_dump_json()
                    )

            interactions = _Interactions()
            models = _Models()

        gen_fb_cli = GeminiClient(api_key="test-key", models=("gemini-3.5-flash-lite",))
        gen_fb_cli._sdk_client = _FastGenerateFallbackClient()  # type: ignore[assignment]
        gen_fb_cli._cached_key = "test-key"
        gen_fb_res = gen_fb_cli.generate_structured(
            prompt="test",
            system_instruction="test",
            response_model=RawVibeMatchOutput,
        )
        assert gen_fb_res.model_used == "gemini-3.1-flash-lite"
        assert "Fast fallback" in gen_fb_res.output.curator_note

        print(
            "PASS: TC-AI-07 (Unconfigured 503, 402 billing->503, 502/504, 503 fallback, thoughts)"
        )
    finally:
        app.dependency_overrides.pop(get_ai_client, None)
        if prev_key is None:
            os.environ.pop("GEMINI_API_KEY", None)
        else:
            os.environ["GEMINI_API_KEY"] = prev_key
