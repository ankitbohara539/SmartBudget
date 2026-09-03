import re
import unicodedata
from dataclasses import dataclass
from typing import Protocol
from uuid import UUID

from app.models import CategorizationSource


@dataclass(frozen=True)
class CategorizationResult:
    category_id: UUID | None
    category_name: str
    source: CategorizationSource
    confidence: float


class TransactionCategorizer(Protocol):
    def categorize(self, merchant: str | None, description: str | None) -> CategorizationResult: ...


BUILT_IN_RULES: dict[str, tuple[str, ...]] = {
    "Food": ("restaurant", "cafe", "pizza", "momo", "bakery", "food"),
    "Transport": ("taxi", "bus", "fuel", "pathao", "indrive"),
    "Housing": ("rent", "landlord"),
    "Utilities": ("electricity", "internet", "water", "worldlink", "nea"),
    "Education": ("school", "course", "book", "tuition"),
    "Health": ("hospital", "pharmacy", "clinic", "medicine"),
    "Entertainment": ("cinema", "movie", "netflix", "spotify"),
    "Shopping": ("mall", "store", "bhat-bhateni", "shopping"),
}


def normalize_text(*values: str | None) -> str:
    text = " ".join(value or "" for value in values).lower()
    text = unicodedata.normalize("NFKD", text)
    return re.sub(r"[^a-z0-9]+", " ", text).strip()


def rule_category_name(
    merchant: str | None, description: str | None, user_rules: list[tuple[str, str]] | None = None
) -> tuple[str | None, float]:
    text = normalize_text(merchant, description)
    for keyword, category in user_rules or []:
        if normalize_text(keyword) in text:
            return category, 0.99
    for category, keywords in BUILT_IN_RULES.items():
        if any(keyword in text for keyword in keywords):
            return category, 0.95
    return None, 0.0
