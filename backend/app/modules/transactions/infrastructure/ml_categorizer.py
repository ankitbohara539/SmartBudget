from dataclasses import dataclass

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

from app.modules.transactions.domain.services import normalize_text


@dataclass(frozen=True)
class MLPrediction:
    category_name: str
    confidence: float
    accepted: bool


class BasicMLCategorizer:
    """Optional, non-blocking TF-IDF classifier for demo-scale labeled data."""

    def __init__(self, threshold: float = 0.55):
        self.threshold = threshold
        self.pipeline: Pipeline | None = None

    def train(self, examples: list[tuple[str, str]], minimum_rows: int = 8) -> bool:
        if len(examples) < minimum_rows or len({label for _, label in examples}) < 2:
            return False
        pipeline = Pipeline(
            [
                ("tfidf", TfidfVectorizer(ngram_range=(1, 2), min_df=1)),
                ("classifier", LogisticRegression(max_iter=500, random_state=42)),
            ]
        )
        pipeline.fit(
            [normalize_text(text) for text, _ in examples], [label for _, label in examples]
        )
        self.pipeline = pipeline
        return True

    def predict(self, merchant: str | None, description: str | None) -> MLPrediction:
        if self.pipeline is None:
            return MLPrediction("Other", 0.0, False)
        try:
            probabilities = self.pipeline.predict_proba([normalize_text(merchant, description)])[0]
            index = int(probabilities.argmax())
            confidence = float(probabilities[index])
            category = str(self.pipeline.classes_[index])
            return MLPrediction(
                category if confidence >= self.threshold else "Other",
                confidence,
                confidence >= self.threshold,
            )
        except Exception:
            return MLPrediction("Other", 0.0, False)
