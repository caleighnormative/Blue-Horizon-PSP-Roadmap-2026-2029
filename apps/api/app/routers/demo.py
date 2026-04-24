"""Demo endpoints — called internally from the Next.js layer for demo pages."""

import time

import structlog
from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.middleware.auth import require_internal_key

logger = structlog.get_logger()

router = APIRouter(
    prefix="/demo",
    tags=["demo"],
    dependencies=[Depends(require_internal_key)],
)

# ── /demo/chat/analyze ────────────────────────────────────────────────────────

_POSITIVE_WORDS = {
    "good",
    "great",
    "excellent",
    "amazing",
    "love",
    "like",
    "best",
    "wonderful",
    "fantastic",
    "helpful",
    "thanks",
    "thank",
    "appreciate",
    "perfect",
    "nice",
    "awesome",
    "brilliant",
    "superb",
    "happy",
    "pleased",
}

_NEGATIVE_WORDS = {
    "bad",
    "terrible",
    "awful",
    "hate",
    "worst",
    "horrible",
    "useless",
    "broken",
    "wrong",
    "stupid",
    "annoying",
    "frustrating",
    "disappointed",
    "poor",
    "ugly",
    "dreadful",
    "disgusting",
    "angry",
    "upset",
}

_QUESTION_STARTERS = (
    "what",
    "how",
    "why",
    "when",
    "where",
    "who",
    "which",
    "is ",
    "are ",
    "can ",
    "could ",
    "would ",
    "should ",
    "do ",
    "does ",
    "did ",
    "will ",
    "was ",
    "were ",
)

_REQUEST_STARTERS = (
    "please",
    "could you",
    "can you",
    "would you",
    "help ",
    "explain ",
    "show ",
    "give ",
    "make ",
    "create ",
    "write ",
    "tell ",
    "describe ",
)


class AnalyzeRequest(BaseModel):
    text: str


class AnalyzeResponse(BaseModel):
    sentiment: str  # "positive" | "negative" | "neutral"
    intent: str  # "question" | "request" | "statement"
    processing_ms: int


@router.post("/chat/analyze")
async def analyze_message(body: AnalyzeRequest) -> AnalyzeResponse:
    """
    NLP enrichment for a chat message: sentiment and intent detection.

    Uses lightweight rule-based logic (no ML deps) to keep latency in the
    low single-digit millisecond range — complementing the Rust layer's
    sub-millisecond structural analysis.
    """
    start = time.perf_counter()

    words = body.text.lower().split()
    pos_count = sum(1 for w in words if w in _POSITIVE_WORDS)
    neg_count = sum(1 for w in words if w in _NEGATIVE_WORDS)

    if pos_count > neg_count:
        sentiment = "positive"
    elif neg_count > pos_count:
        sentiment = "negative"
    else:
        sentiment = "neutral"

    text_lower = body.text.lower().strip()
    if body.text.strip().endswith("?") or any(text_lower.startswith(s) for s in _QUESTION_STARTERS):
        intent = "question"
    elif any(text_lower.startswith(s) for s in _REQUEST_STARTERS):
        intent = "request"
    else:
        intent = "statement"

    elapsed_ms = max(1, int((time.perf_counter() - start) * 1000))

    logger.debug(
        "chat.analyze",
        sentiment=sentiment,
        intent=intent,
        processing_ms=elapsed_ms,
    )

    return AnalyzeResponse(sentiment=sentiment, intent=intent, processing_ms=elapsed_ms)
