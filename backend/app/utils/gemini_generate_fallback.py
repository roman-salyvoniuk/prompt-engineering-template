import logging
import time
from collections.abc import Sequence
from typing import Any, TypeVar

import httpx
from fastapi import HTTPException, status
from google.genai import errors, types
from pydantic import BaseModel, ValidationError

from app.types.ai import AiGenerationResult

logger = logging.getLogger(__name__)

TModel = TypeVar("TModel", bound=BaseModel)

RETRYABLE_STATUS_CODES = frozenset({408, 429, 500, 503, 504})
FAST_GENERATE_FALLBACK_MODELS: tuple[str, ...] = (
    "gemini-3.1-flash-lite",
    "gemini-3.5-flash-lite",
)


def extract_error_status_code(exc: Exception) -> int | None:
    """Extracts HTTP status code from google-genai APIError or Interactions APIError."""
    for attr in ("status_code", "code"):
        val = getattr(exc, attr, None)
        if isinstance(val, int):
            return val
    return None


def strip_json_fences(raw_text: str) -> str:
    """Removes optional markdown ```json fences around structured model responses."""
    text = raw_text.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    return text


def _build_fast_model_list(configured_models: Sequence[str]) -> list[str]:
    ordered: list[str] = []
    for candidate in (*FAST_GENERATE_FALLBACK_MODELS, *configured_models):
        if "flash-lite" in candidate and candidate not in ordered:
            ordered.append(candidate)
    return ordered


def try_generate_content_fallback(
    *,
    models_api: Any,
    configured_models: Sequence[str],
    prompt: str,
    system_instruction: str,
    response_model: type[TModel],
    temperature: float,
    attempt_timeout_seconds: float,
    deadline: float,
) -> tuple[AiGenerationResult[TModel] | None, bool]:
    """Tries standard generate_content API with fast flash-lite models when Interactions stalls."""
    saw_timeout = False
    for model_name in _build_fast_model_list(configured_models):
        remaining = deadline - time.monotonic()
        if remaining <= 1.0:
            saw_timeout = True
            break

        timeout_ms = max(1000, int(min(attempt_timeout_seconds, remaining) * 1000))
        try:
            response = models_api.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=temperature,
                    response_mime_type="application/json",
                    response_schema=response_model,
                    http_options=types.HttpOptions(timeout=timeout_ms),
                ),
            )
        except (httpx.TimeoutException, TimeoutError):
            saw_timeout = True
            logger.warning("Gemini generate_content %s timed out", model_name)
            continue
        except httpx.RequestError as exc:
            logger.warning(
                "Gemini generate_content %s network error (%s)", model_name, type(exc).__name__
            )
            continue
        except errors.APIError as exc:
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
            if code in (408, 504):
                saw_timeout = True
            logger.warning("Gemini generate_content %s returned HTTP %s", model_name, code)
            continue

        cleaned = strip_json_fences(getattr(response, "text", None) or "")
        if not cleaned:
            logger.warning("Gemini generate_content %s returned empty text", model_name)
            continue

        try:
            parsed = response_model.model_validate_json(cleaned)
            return AiGenerationResult(
                output=parsed, model_used=model_name, thought_summary=None
            ), saw_timeout
        except ValidationError:
            logger.warning(
                "Gemini generate_content %s returned invalid JSON for %s",
                model_name,
                response_model.__name__,
            )
            continue

    return None, saw_timeout
