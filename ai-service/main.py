import logging
import secrets

from fastapi import FastAPI, Header, HTTPException, Depends

import config
import llm_advisor
import rule_advisor
from advisor_tools import map_grade_to_score
from prediction import PredictionHelper
from schemas import ChatRequest, ChatResponse, PredictRequest, PredictResponse, StatusResponse

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("ai-advisor")

app = FastAPI(
    title="Academic GPA AI Advisor Service",
    description="Python FastAPI gateway for GenAI processing and academic advice.",
    version="2.0.0",
    # Interactive API docs are only exposed outside production
    docs_url=None if config.IS_PRODUCTION else "/docs",
    redoc_url=None if config.IS_PRODUCTION else "/redoc",
    openapi_url=None if config.IS_PRODUCTION else "/openapi.json",
)

# No CORS middleware on purpose: only the backend calls this service (server to server), never a browser.


# Shared Secret Key Authentication (constant-time comparison)
async def verify_api_key(x_api_key: str = Header(None)):
    if not x_api_key or not secrets.compare_digest(x_api_key.encode(), config.SHARED_API_KEY.encode()):
        raise HTTPException(status_code=401, detail="Unauthorized: Invalid API Key")


# Endpoints
@app.get("/health", response_model=StatusResponse)
def health_check():
    return StatusResponse(
        status="healthy",
        service="AI Advisor",
        llmEnabled=llm_advisor.is_enabled(),
        model=config.GEMINI_MODEL if llm_advisor.is_enabled() else None,
    )


@app.get("/")
def read_root():
    return {"message": "Academic GPA AI Advisor Service is running."}


@app.post("/ai/advisor/chat", response_model=ChatResponse, dependencies=[Depends(verify_api_key)])
def advisor_chat(request: ChatRequest):
    if llm_advisor.is_enabled():
        try:
            text, tokens, provider = llm_advisor.answer(request)
            text, mood = llm_advisor.split_mood(text)
            return ChatResponse(response=text, tokensUsed=tokens, provider=provider, mood=mood)
        except llm_advisor.LlmUnavailableError as exc:
            logger.warning("LLM unavailable, falling back to rule engine: %s", exc)

    # Rule-based fallback (no API key, quota exhausted, timeout...)
    text = rule_advisor.answer(request)
    if request.attachments:
        # The rule engine cannot read files; say so instead of silently ignoring them
        note = ("> ⚠️ Cố vấn AI đang tạm thời không khả dụng nên chưa đọc được tệp đính kèm. Bạn hãy gửi lại sau ít phút.\n\n"
                if request.preferredLanguage == "vi" else
                "> ⚠️ The AI advisor is temporarily unavailable, so the attached files could not be read. Please resend them in a few minutes.\n\n")
        text = note + text
    return ChatResponse(
        response=text,
        tokensUsed=max(len(text) // 3 + len(request.message) // 3, 50),
        provider="RuleEngine-V3"
    )


@app.post("/ai/predict/final-score", response_model=PredictResponse, dependencies=[Depends(verify_api_key)])
def predict_final_score(request: PredictRequest):
    # Map target grade
    target_score = map_grade_to_score(request.targetGrade)

    result = PredictionHelper.calculate_required_final_score(
        request.attendanceScore,
        request.continuousScore,
        target_score
    )

    return PredictResponse(
        targetScoreThreshold=result["targetScoreThreshold"],
        requiredFinalExamScore=result["requiredFinalExamScore"],
        feasibility=result["feasibility"],
        advice=result["advice"]
    )
