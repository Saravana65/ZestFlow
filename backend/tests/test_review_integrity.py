from __future__ import annotations

from datetime import datetime, timedelta

import pytest

from config import IST_TZ
from core.review_integrity import (
    ReviewIntegrityGuard,
    ReviewRateLimitError,
    ReviewValidationError,
)


def test_hmac_review_token_generation_and_verification():
    guard = ReviewIntegrityGuard(secret_key="unit-test-secret", max_text_length=200)
    token_101 = guard.issue_order_review_token("ORD_101")
    assert guard.verify_order_review_token("ORD_101", token_101) is True
    assert guard.verify_order_review_token("ORD_102", token_101) is False
    assert guard.verify_order_review_token("ORD_101", "wrong-token") is False
    assert guard.verify_order_review_token("ORD_101", None) is False


def test_rating_timestamp_spam_and_rate_limit_checks():
    guard = ReviewIntegrityGuard(max_text_length=100, max_submissions_per_minute=2)
    assert guard.validate_rating(4.5) == 4.5
    with pytest.raises(ReviewValidationError):
        guard.validate_rating(5.5)
    with pytest.raises(ReviewValidationError):
        guard.validate_rating(0.5)

    now = datetime.now(IST_TZ)
    with pytest.raises(ReviewValidationError):
        guard.validate_timestamp(now + timedelta(minutes=10), eval_now=now)

    with pytest.raises(ReviewValidationError):
        guard.validate_and_check_spam("aaaaaaaaaaaaaaa spam!")
    with pytest.raises(ReviewValidationError):
        guard.validate_and_check_spam("Visit http://a.example and https://b.example now!")
    with pytest.raises(ReviewValidationError):
        guard.validate_and_check_spam("x" * 101)

    guard.check_rate_limit("user:1")
    guard.check_rate_limit("user:1")
    with pytest.raises(ReviewRateLimitError):
        guard.check_rate_limit("user:1")
