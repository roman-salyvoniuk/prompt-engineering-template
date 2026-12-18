import os
from functools import lru_cache

from dotenv import load_dotenv

from app.utils.paths import get_backend_root

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
DEFAULT_GEMINI_FALLBACK_MODELS: tuple[str, ...] = (
    "gemini-3.1-flash-lite",
    "gemini-3.8-flash",
    "gemini-4-hydrogen",
)


@lru_cache(maxsize=1)
def load_backend_env() -> None:
    """Loads backend/.env once without overriding existing process environment variables."""
    env_path = get_backend_root() / ".env"
    if env_path.is_file():
        load_dotenv(dotenv_path=env_path, override=False)


def get_gemini_api_key() -> str | None:
    load_backend_env()
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    return key or None


def get_steamgriddb_api_key() -> str | None:
    load_backend_env()
    key = os.environ.get("STEAMGRIDDB_API_KEY", "").strip()
    return key or None


def get_gemini_primary_model() -> str:
    load_backend_env()
    model = os.environ.get("GEMINI_MODEL", "").strip()
    return model or DEFAULT_GEMINI_MODEL


def get_gemini_models() -> tuple[str, ...]:
    """Returns ordered, deduplicated Gemini model chain (primary + fallbacks)."""
    primary = get_gemini_primary_model()
    raw_fallbacks = os.environ.get("GEMINI_FALLBACK_MODELS", "").strip()
    fallbacks = (
        tuple(part.strip() for part in raw_fallbacks.split(",") if part.strip())
        if raw_fallbacks
        else DEFAULT_GEMINI_FALLBACK_MODELS
    )

    ordered: list[str] = []
    for candidate in (primary, *fallbacks):
        if candidate and candidate not in ordered:
            ordered.append(candidate)
    return tuple(ordered)
