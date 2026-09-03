from decimal import Decimal
from uuid import uuid4

import pytest

from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.modules.budgets.domain.services import calculate_budget_status
from app.modules.predictions.application.service import predict_next_month
from app.modules.transactions.domain.services import normalize_text, rule_category_name
from app.modules.transactions.infrastructure.ml_categorizer import BasicMLCategorizer


def test_password_hashing_and_verification():
    encoded = hash_password("StrongPass123")
    assert encoded != "StrongPass123"
    assert encoded.startswith("$argon2id$")
    assert verify_password("StrongPass123", encoded)
    assert not verify_password("wrong", encoded)


def test_jwt_round_trip():
    user_id = uuid4()
    assert decode_access_token(create_access_token(user_id)) == user_id


def test_budget_statuses():
    assert calculate_budget_status(Decimal("50"), Decimal("100"), 80).status == "ON_TRACK"
    assert calculate_budget_status(Decimal("80"), Decimal("100"), 80).status == "WARNING"
    exceeded = calculate_budget_status(Decimal("120"), Decimal("100"), 80)
    assert exceeded.status == "EXCEEDED"
    assert exceeded.remaining == 0


def test_budget_rejects_invalid_limit():
    with pytest.raises(ValueError):
        calculate_budget_status(Decimal("10"), Decimal("0"), 80)


def test_rule_categorization_is_normalized_and_explainable():
    assert normalize_text("Café!", "PIZZA") == "cafe pizza"
    assert rule_category_name("Himalayan Cafe", "lunch") == ("Food", 0.95)
    assert rule_category_name("Any", "daily commute", [("commute", "Transport")]) == (
        "Transport",
        0.99,
    )


def test_prediction_with_sufficient_history_is_non_negative():
    result = predict_next_month([Decimal("100"), Decimal("120"), Decimal("140"), Decimal("160")], 4)
    assert result.available
    assert result.amount == Decimal("180.0")
    assert result.amount >= 0


def test_prediction_reports_insufficient_history():
    result = predict_next_month([Decimal("100"), Decimal("120")], 4)
    assert not result.available
    assert result.reason == "NOT_ENOUGH_HISTORY"
    assert result.amount is None


def test_ml_low_confidence_falls_back_to_other():
    examples = [
        ("pizza cafe", "Food"),
        ("restaurant lunch", "Food"),
        ("coffee bakery", "Food"),
        ("bus ticket", "Transport"),
        ("taxi ride", "Transport"),
        ("fuel station", "Transport"),
        ("internet bill", "Utilities"),
        ("electricity payment", "Utilities"),
    ]
    classifier = BasicMLCategorizer(threshold=1.01)
    assert classifier.train(examples)
    prediction = classifier.predict("unknown merchant", "miscellaneous item")
    assert not prediction.accepted
    assert prediction.category_name == "Other"
