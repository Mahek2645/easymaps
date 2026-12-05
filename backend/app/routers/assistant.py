from fastapi import APIRouter, Depends

from app.schemas import AssistantRequest, AssistantResponse
from app.services.assistant import answer_user_question
from app.services.geospatial import get_geospatial_provider

router = APIRouter(prefix="/assistant", tags=["AI Assistant"])


@router.post("/chat", response_model=AssistantResponse)
async def chat_with_assistant(
    payload: AssistantRequest,
    provider=Depends(get_geospatial_provider),
):
    return await answer_user_question(payload, provider=provider)
