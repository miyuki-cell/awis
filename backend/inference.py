from pathlib import Path
import math
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler


ROOT = Path(__file__).resolve().parents[1]

DATA = (
    ROOT
    / "data/processed/northwestern/northwestern_longitudinal.csv"
)

SIGNALS = ("VOC", "WVF")
DAY = 3

LABELS = {
    0: "control",
    1: "infected",
}


class AWISInference:
    def __init__(self, data_path=DATA):
        self.data_path = Path(data_path)
        self.models = {}
        self.metadata = {}

        self._load_models()

    def _load_models(self):
        if not self.data_path.exists():
            raise FileNotFoundError(
                f"Dataset not found: {self.data_path}"
            )

        df = pd.read_csv(self.data_path)

        required = {"signal", "day", "group", "value"}
        missing = required - set(df.columns)

        if missing:
            raise ValueError(
                f"Missing dataset columns: {sorted(missing)}"
            )

        for signal in SIGNALS:
            subset = df[
                (df["signal"] == signal)
                & (df["day"] == DAY)
            ].copy()

            if subset.empty:
                raise ValueError(
                    f"No Day {DAY} data found for {signal}"
                )

            if subset["value"].isna().any():
                raise ValueError(
                    f"Missing values found in {signal}"
                )

            X = subset[["value"]]
            y = subset["group"].map({
                "control": 0,
                "infected": 1,
            })

            if y.isna().any() or y.nunique() != 2:
                raise ValueError(
                    f"Invalid class labels for {signal}"
                )

            model = make_pipeline(
                StandardScaler(),
                LogisticRegression(
                    class_weight="balanced",
                    max_iter=1000,
                ),
            )

            model.fit(X, y)

            self.models[signal] = model

            self.metadata[signal] = {
                "training_samples": len(subset),
                "control_samples": int((y == 0).sum()),
                "infected_samples": int((y == 1).sum()),
                "input_feature": "day3_normalized_value",
                "training_day": DAY,
            }

    def predict(self, signal, value):
        signal = str(signal).upper()

        if signal not in self.models:
            raise ValueError(
                f"Unsupported signal: {signal}. "
                f"Choose one of {SIGNALS}."
            )

        try:
            value = float(value)
        except (TypeError, ValueError):
            raise ValueError("Value must be numeric.")

        if not math.isfinite(value) or value < 0:
            raise ValueError(
                "Value must be a finite, non-negative number."
            )

        model = self.models[signal]

        prediction = int(
            model.predict(pd.DataFrame({"value": [value]}))[0]
        )

        probabilities = model.predict_proba(
            pd.DataFrame({"value": [value]})
        )[0]

        probability_map = {
            LABELS[int(class_id)]: float(probability)
            for class_id, probability
            in zip(model.classes_, probabilities)
        }

        return {
            "signal": signal,
            "day": DAY,
            "input_value": value,
            "prediction": LABELS[prediction],
            "probability": {
                "control": probability_map["control"],
                "infected": probability_map["infected"],
            },
            "model_info": {
                "algorithm": "StandardScaler + LogisticRegression",
                "training_samples": self.metadata[signal][
                    "training_samples"
                ],
                "dataset": "Northwestern mouse wound study",
            },
            "limitations": [
                "Experimental model based on mouse-study data.",
                "Not clinically validated on human wounds.",
                "Not a medical diagnosis.",
                "Input is intended for Day 3 normalized signal values.",
                "Probabilities are not calibrated clinical risks.",
            ],
        }


if __name__ == "__main__":
    engine = AWISInference()

    print("AWIS INFERENCE ENGINE")

    for signal in SIGNALS:
        print(f"\n{signal}")
        print("Training:", engine.metadata[signal])

        result = engine.predict(signal, 2.5)
        print("Test prediction:", result)
