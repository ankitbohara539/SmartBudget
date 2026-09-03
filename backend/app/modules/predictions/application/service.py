from dataclasses import dataclass
from decimal import Decimal

import numpy as np
from sklearn.linear_model import LinearRegression


@dataclass(frozen=True)
class PredictionResult:
    available: bool
    amount: Decimal | None
    trained_rows: int
    reason: str | None = None


def predict_next_month(monthly_totals: list[Decimal], minimum_months: int = 4) -> PredictionResult:
    if len(monthly_totals) < minimum_months:
        return PredictionResult(False, None, len(monthly_totals), "NOT_ENOUGH_HISTORY")
    try:
        x = np.arange(len(monthly_totals), dtype=float).reshape(-1, 1)
        y = np.array([float(value) for value in monthly_totals], dtype=float)
        amount = max(0.0, float(LinearRegression().fit(x, y).predict([[len(y)]])[0]))
        return PredictionResult(True, Decimal(str(round(amount, 2))), len(monthly_totals))
    except Exception:
        return PredictionResult(False, None, len(monthly_totals), "MODEL_FAILED")
