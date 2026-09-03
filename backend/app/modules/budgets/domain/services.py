from dataclasses import dataclass
from decimal import Decimal


@dataclass(frozen=True)
class BudgetStatus:
    spent: Decimal
    remaining: Decimal
    utilization_percentage: Decimal
    status: str


def calculate_budget_status(spent: Decimal, limit: Decimal, threshold: int) -> BudgetStatus:
    if limit <= 0:
        raise ValueError("Budget limit must be greater than zero")
    utilization = (spent / limit * Decimal("100")).quantize(Decimal("0.01"))
    status = "EXCEEDED" if spent > limit else "WARNING" if utilization >= threshold else "ON_TRACK"
    return BudgetStatus(spent, max(limit - spent, Decimal("0")), utilization, status)
