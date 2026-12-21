from pathlib import Path
import pandas as pd

from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import LeaveOneOut, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / "data/processed/northwestern/northwestern_features.csv"

df = pd.read_csv(INPUT)

for signal in ["VOC", "WVF"]:
    subset = df[df["signal"] == signal].copy()

    X = subset[["mean"]]
    y = subset["group"]

    model = make_pipeline(
        StandardScaler(),
        LogisticRegression(
            class_weight="balanced",
            random_state=42
        )
    )

    probabilities = cross_val_predict(
        model,
        X,
        y,
        cv=LeaveOneOut(),
        method="predict_proba"
    )

    # Alphabetical class order: control, infected.
    subset["prob_infected"] = probabilities[:, 1]
    subset["prediction"] = [
        "infected" if p >= 0.5 else "control"
        for p in probabilities[:, 1]
    ]

    subset["correct"] = (
        subset["group"] == subset["prediction"]
    )

    print(f"\n {signal} PREDICTIONS ")

    print(
        subset[
            [
                "series_id",
                "group",
                "mean",
                "prob_infected",
                "prediction",
                "correct",
            ]
        ]
        .sort_values("prob_infected")
        .round(4)
        .to_string(index=False)
    )

    print("\nMisclassified series:")
    errors = subset[~subset["correct"]]

    if errors.empty:
        print("None")
    else:
        print(errors[
            ["series_id", "group", "mean", "prob_infected"]
        ].to_string(index=False))
