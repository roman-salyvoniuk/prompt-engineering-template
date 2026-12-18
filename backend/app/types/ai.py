from dataclasses import dataclass
from typing import Generic, Literal, Protocol, TypeVar

from pydantic import BaseModel

AiTone = Literal["editorial", "playful"]
GamerDnaTone = Literal["editorial", "roast"]
AiLanguage = Literal["auto", "uk", "en"]
AiCommandMode = Literal["action", "discovery", "general"]
AppView = Literal["catalog", "details", "library", "profile", "ai_lab"]
UiTheme = Literal["light", "dark"]

TModel = TypeVar("TModel", bound=BaseModel)


@dataclass(frozen=True, slots=True)
class AiGenerationResult(Generic[TModel]):
    """Structured generation result plus model identity and optional thought summary."""

    output: TModel
    model_used: str
    thought_summary: str | None = None


class AiClientProtocol(Protocol):
    """Protocol implemented by GeminiClient and offline test fakes."""

    @property
    def configured(self) -> bool: ...

    @property
    def primary_model(self) -> str: ...

    def generate_structured(
        self,
        *,
        prompt: str,
        system_instruction: str,
        response_model: type[TModel],
        temperature: float = 0.7,
    ) -> AiGenerationResult[TModel]: ...
