import logging
import time
from typing import TypeVar

import httpx
from fastapi import HTTPException, status
from google import genai
from google.genai import _interactions_errors as ie
from google.genai import errors, interactions
from pydantic import BaseModel, ValidationError

from app.types.ai import AiGenerationResult
from app.utils.config import DEFAULT_GEMINI_MODEL, get_gemini_api_key, get_gemini_models
from app.utils.gemini_generate_fallback import (
    RETRYABLE_STATUS_CODES,
    extract_error_status_code,
    strip_json_fences,
    try_generate_content_fallback,
)

logger = logging.getLogger(__name__)

TModel = TypeVar("TModel", bound=BaseModel)

DEFAULT_ATTEMPT_TIMEOUT_SECONDS = 14.0
DEFAULT_TOTAL_BUDGET_SECONDS = 42.0


def _extract_interaction_text(result: interactions.Interaction) -> str:
    if result.output_text and result.output_text.strip():
        return result.output_text

    if result.steps:
        chunks: list[str] = []
        for step in result.steps:
            if getattr(step, "type", None) != "model_output":
                continue
            content = getattr(step, "content", None)
            if not content:
                continue
            for item in content:
                text = getattr(item, "text", None)
                if isinstance(text, str) and text:
                    chunks.append(text)
        if chunks:
            return "".join(chunks)

    return ""


def _extract_thought_summary(result: interactions.Interaction) -> str | None:
    if not result.steps:
        return None
    parts: list[str] = []
    for step in result.steps:
        if getattr(step, "type", None) != "thought":
            continue
        summary = getattr(step, "summary", None)
        if not summary:
            continue
        for block in summary:
            text = getattr(block, "text", None)
            if isinstance(text, str) and text.strip():
                parts.append(text.strip())
    return "\n\n".join(parts) if parts else None


def _thinking_level_for_model(model_name: str) -> interactions.ThinkingLevel:
    return "low" if "flash-lite" in model_name else "medium"


class GeminiClient:
    """Gemini Interactions API client with structured JSON output and fallback chain."""

    @classmethod
    def from_env(cls) -> "GeminiClient":
        return cls()

    def __init__(
        self,
        *,
        api_key: str | None = None,
        models: tuple[str, ...] | None = None,
        attempt_timeout_seconds: float = DEFAULT_ATTEMPT_TIMEOUT_SECONDS,
        total_budget_seconds: float = DEFAULT_TOTAL_BUDGET_SECONDS,
    ) -> None:
        self._explicit_api_key = api_key
        self._explicit_models = models
        self._attempt_timeout_seconds = attempt_timeout_seconds
        self._total_budget_seconds = total_budget_seconds
        self._cached_key: str | None = None
        self._sdk_client: genai.Client | None = None

    def _resolve_api_key(self) -> str | None:
        if self._explicit_api_key is not None:
            key = self._explicit_api_key.strip()
            return key or None
        return get_gemini_api_key()

    def _resolve_models(self) -> tuple[str, ...]:
        if self._explicit_models is not None:
            return self._explicit_models
        return get_gemini_models()

    @property
    def configured(self) -> bool:
        return self._resolve_api_key() is not None

    @property
    def primary_model(self) -> str:
        models = self._resolve_models()
        return models[0] if models else DEFAULT_GEMINI_MODEL

    def _get_sdk_client(self, api_key: str) -> genai.Client:
        if self._sdk_client is None or self._cached_key != api_key:
            self._sdk_client = genai.Client(
                api_key=api_key,
                http_options={"retry_options": {"attempts": 1}},
            )
            self._cached_key = api_key
        return self._sdk_client

    def generate_structured(
        self,
        *,
        prompt: str,
        system_instruction: str,
        response_model: type[TModel],
        temperature: float = 0.7,
    ) -> AiGenerationResult[TModel]:
        api_key = self._resolve_api_key()
        if not api_key:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=(
                    "Antigravity AI is not configured. Set GEMINI_API_KEY in backend/.env "
                    "and restart the backend server."
                ),
            )

        models = self._resolve_models()
        client = self._get_sdk_client(api_key)
        schema = response_model.model_json_schema()
        deadline = time.monotonic() + self._total_budget_seconds
        models_api = getattr(client, "models", None)
        tried_generate_fallback = False

        last_transient_error: str | None = None
        timed_out = False

        for index, model_name in enumerate(models):
            remaining = deadline - time.monotonic()
            if remaining <= 0.5:
                timed_out = True
                break

            attempt_timeout = min(self._attempt_timeout_seconds, remaining)
            has_fallback = index < len(models) - 1 or (
                models_api is not None and not tried_generate_fallback
            )

            should_try_fast_fallback = False
            try:
                raw_result = client.interactions.create(
                    model=model_name,
                    input=prompt,
                    system_instruction=system_instruction,
                    store=False,
                    stream=False,
                    generation_config={
                        "temperature": temperature,
                        "thinking_level": _thinking_level_for_model(model_name),
                        "thinking_summaries": "auto",
                    },
                    response_format={
                        "type": "text",
                        "mime_type": "application/json",
                        "schema": schema,
                    },
                    timeout=attempt_timeout,
                )
            except (ie.APITimeoutError, httpx.TimeoutException, TimeoutError) as exc:
                timed_out = True
                logger.warning(
                    "Gemini model %s timed out after %.1fs; trying fallback=%s",
                    model_name,
                    attempt_timeout,
                    has_fallback,
                )
                if has_fallback and (deadline - time.monotonic()) > 2.0:
                    should_try_fast_fallback = True
                else:
                    raise HTTPException(
                        status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                        detail="Antigravity AI timed out while waiting for Gemini.",
                    ) from exc
            except (ie.APIConnectionError, httpx.RequestError) as exc:
                logger.warning(
                    "Gemini model %s connection error (%s); trying fallback=%s",
                    model_name,
                    type(exc).__name__,
                    has_fallback,
                )
                if has_fallback and (deadline - time.monotonic()) > 2.0:
                    should_try_fast_fallback = True
                else:
                    raise HTTPException(
                        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                        detail="Unable to reach Google Gemini API. Check network connectivity.",
                    ) from exc
            except (errors.APIError, ie.APIError) as exc:
                code = extract_error_status_code(exc)
                if code == 402:
                    raise HTTPException(
                        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                        detail=(
                            "Gemini API prepayment credits are depleted or billing is required "
                            "in Google AI Studio."
                        ),
                    ) from exc
                if code in (401, 403):
                    raise HTTPException(
                        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                        detail=(
                            "Gemini API key was rejected or lacks permission. "
                            "Verify GEMINI_API_KEY in backend/.env."
                        ),
                    ) from exc
                if code in RETRYABLE_STATUS_CODES or code == 404:
                    logger.warning(
                        "Gemini model %s returned HTTP %s; trying fallback=%s",
                        model_name,
                        code,
                        has_fallback,
                    )
                    last_transient_error = f"HTTP {code} from {model_name}"
                    if has_fallback:
                        should_try_fast_fallback = True
                    else:
                        if code in (408, 504):
                            raise HTTPException(
                                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                                detail="Antigravity AI timed out while contacting Gemini.",
                            ) from exc
                        raise HTTPException(
                            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                            detail=(
                                "Antigravity AI is temporarily busy across Gemini models. "
                                "Please try again in a moment."
                            ),
                        ) from exc
                else:
                    raise HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail=f"Gemini API returned an upstream error (HTTP {code}).",
                    ) from exc

            if not should_try_fast_fallback:
                if not isinstance(raw_result, interactions.Interaction):
                    raise HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail="Gemini returned an unexpected streaming response.",
                    )

                if raw_result.status == "failed":
                    logger.warning("Gemini model %s interaction failed", model_name)
                    last_transient_error = f"Interaction failed on {model_name}"
                    if has_fallback:
                        should_try_fast_fallback = True
                    else:
                        raise HTTPException(
                            status_code=status.HTTP_502_BAD_GATEWAY,
                            detail="Gemini interaction failed to generate a response.",
                        )
                else:
                    cleaned = strip_json_fences(_extract_interaction_text(raw_result))
                    if not cleaned:
                        if has_fallback:
                            should_try_fast_fallback = True
                        else:
                            raise HTTPException(
                                status_code=status.HTTP_502_BAD_GATEWAY,
                                detail="Gemini returned an empty response.",
                            )
                    else:
                        try:
                            parsed = response_model.model_validate_json(cleaned)
                            return AiGenerationResult(
                                output=parsed,
                                model_used=model_name,
                                thought_summary=_extract_thought_summary(raw_result),
                            )
                        except ValidationError as exc:
                            logger.warning(
                                "Gemini model %s produced invalid JSON for %s",
                                model_name,
                                response_model.__name__,
                            )
                            if has_fallback:
                                should_try_fast_fallback = True
                            else:
                                raise HTTPException(
                                    status_code=status.HTTP_502_BAD_GATEWAY,
                                    detail="Gemini returned an invalid structured response.",
                                ) from exc

            if should_try_fast_fallback and models_api is not None and not tried_generate_fallback:
                tried_generate_fallback = True
                fast_result, fast_timed_out = try_generate_content_fallback(
                    models_api=models_api,
                    configured_models=models,
                    prompt=prompt,
                    system_instruction=system_instruction,
                    response_model=response_model,
                    temperature=temperature,
                    attempt_timeout_seconds=self._attempt_timeout_seconds,
                    deadline=deadline,
                )
                timed_out = timed_out or fast_timed_out
                if fast_result is not None:
                    return fast_result

        if timed_out:
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail="Antigravity AI exceeded its response time budget.",
            )

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                f"Antigravity AI could not complete the request ({last_transient_error or 'unavailable'})."
            ),
        )
