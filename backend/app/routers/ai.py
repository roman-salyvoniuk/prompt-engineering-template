from fastapi import APIRouter, Body, Depends

from app.dependencies import get_ai_service, get_current_user, get_optional_current_user
from app.models.ai import (
    AiCommandRequest,
    AiCommandResponse,
    AiStatusResponse,
    GamerDnaRequest,
    GamerDnaResponse,
    GameVerdictRequest,
    GameVerdictResponse,
    VibeMatchRequest,
    VibeMatchResponse,
)
from app.models.user import UserResponse
from app.services.ai_service import AiService

router = APIRouter(prefix="/ai", tags=["ai"])


@router.get("/status", response_model=AiStatusResponse)
def get_ai_status(
    ai_service: AiService = Depends(get_ai_service),
) -> AiStatusResponse:
    return ai_service.get_status()


@router.post("/vibe-match", response_model=VibeMatchResponse)
def vibe_match(
    req: VibeMatchRequest,
    current_user: UserResponse | None = Depends(get_optional_current_user),
    ai_service: AiService = Depends(get_ai_service),
) -> VibeMatchResponse:
    return ai_service.vibe_match(req, current_user)


@router.post("/gamer-dna", response_model=GamerDnaResponse)
def gamer_dna(
    req: GamerDnaRequest = Body(default_factory=GamerDnaRequest),
    current_user: UserResponse = Depends(get_current_user),
    ai_service: AiService = Depends(get_ai_service),
) -> GamerDnaResponse:
    return ai_service.gamer_dna(req, current_user)


@router.post("/games/{game_id}/verdict", response_model=GameVerdictResponse)
def game_verdict(
    game_id: str,
    req: GameVerdictRequest = Body(default_factory=GameVerdictRequest),
    current_user: UserResponse | None = Depends(get_optional_current_user),
    ai_service: AiService = Depends(get_ai_service),
) -> GameVerdictResponse:
    return ai_service.game_verdict(game_id, req, current_user)


@router.post("/command", response_model=AiCommandResponse)
def run_command(
    req: AiCommandRequest,
    current_user: UserResponse | None = Depends(get_optional_current_user),
    ai_service: AiService = Depends(get_ai_service),
) -> AiCommandResponse:
    return ai_service.run_command(req, current_user)
