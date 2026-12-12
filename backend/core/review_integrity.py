from __future__ import annotations

import hmac
import hashlib
import math
import re
import secrets
import time
from collections import deque
from datetime import datetime
from typing import Optional

from config import IST_TZ

_URL_RE = re.compile(r"https?://\S+|www\.\S+", re.IGNORECASE)
_REPEATED_CHAR_RE = re.compile(r"(.)\1{9,}")
_HTML_TAG_RE = re.compile(r"<[^>]+>")


class ReviewValidationError(ValueError):
    """Raised when a review fails rating, length, timestamp, or anti-spam rules."""


class ReviewAuthorizationError(PermissionError):
    """Raised when a review token is missing or invalid for the target order."""


class ReviewRateLimitError(RuntimeError):
    """Raised when review submissions exceed configured rate limits."""


class ReviewIntegrityGuard:
    """
    Enforces review authenticity, HMAC order-scoped authorization tokens,
    anti-spam heuristics, rating/length validation, and submission rate limiting.
    """

    def __init__(
        self,
        secret_key: Optional[str] = None,
        max_text_length: int = 2000,
        max_submissions_per_minute: int = 10,
    ) -> None:
        self._secret_bytes = (
            secret_key.encode("utf-8") if secret_key else secrets.token_bytes(32)
        )
        self.max_text_length = max(50, int(max_text_length))
        self.max_submissions_per_minute = max(1, int(max_submissions_per_minute))
        self._submission_windows: dict[str, deque[float]] = {}

    def issue_order_review_token(self, order_id: str) -> str:
        """Issue an order-scoped HMAC-SHA256 authorization token for a delivered simulation order."""
        msg = order_id.strip().encode("utf-8")
        return hmac.new(self._secret_bytes, msg, hashlib.sha256).hexdigest()

    def verify_order_review_token(self, order_id: str, provided_token: Optional[str]) -> bool:
        if not provided_token or not order_id:
            return False
        expected = self.issue_order_review_token(order_id)
        return hmac.compare_digest(expected, provided_token.strip())

    def validate_rating(self, rating: float) -> float:
        if isinstance(rating, bool) or not isinstance(rating, (int, float)):
            raise ReviewValidationError("Rating must be a numeric value between 1 and 5")
        val = float(rating)
        if math.isnan(val) or math.isinf(val) or not (1.0 <= val <= 5.0):
            raise ReviewValidationError("Rating must be between 1.0 and 5.0")
        return round(val, 2)

    def validate_timestamp(self, created_at: datetime, eval_now: Optional[datetime] = None) -> datetime:
        if created_at.tzinfo is None or created_at.utcoffset() is None:
            raise ReviewValidationError("Review timestamp must be timezone-aware ISO 8601")
        reference = eval_now or datetime.now(IST_TZ)
        if created_at.timestamp() > reference.timestamp() + 2.0:
            raise ReviewValidationError("Review timestamp cannot be in the future")
        return created_at.astimezone(IST_TZ)

    def validate_and_check_spam(self, review_text: str) -> str:
        stripped_html = _HTML_TAG_RE.sub("", review_text or "")
        cleaned = " ".join(stripped_html.strip().split())
        if len(cleaned) < 3:
            raise ReviewValidationError("Review text is too short (minimum 3 non-space characters)")
        if len(cleaned) > self.max_text_length:
            raise ReviewValidationError(
                f"Review text exceeds maximum length of {self.max_text_length} characters"
            )
        if _REPEATED_CHAR_RE.search(cleaned):
            raise ReviewValidationError("Review text flagged as spam (excessive repeated characters)")
        urls = _URL_RE.findall(cleaned)
        if len(urls) >= 2:
            raise ReviewValidationError("Review text flagged as spam (multiple promotional links)")
        words = cleaned.lower().split()
        if len(words) >= 8 and len(set(words)) <= 2:
            raise ReviewValidationError("Review text flagged as spam (repetitive word flooding)")
        return cleaned

    def check_rate_limit(self, actor_key: str) -> None:
        now = time.monotonic()
        dq = self._submission_windows.setdefault(actor_key, deque())
        while dq and (now - dq[0]) >= 60.0:
            dq.popleft()
        if len(dq) >= self.max_submissions_per_minute:
            raise ReviewRateLimitError(
                f"Review submission rate limit exceeded ({self.max_submissions_per_minute}/min)"
            )
        dq.append(now)
