from pathlib import Path

import pandas as pd
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import LeaveOneOut, cross_val_predict
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    confusion_matrix,
    classification_report,
)

ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / "data/processed/northwestern/northwestern_features.csv"

df = pd.read_csv(INPUT)

FEATURE_SETS = {
    "mean_only": [
        "mean",
    ],
    "temporal": [
        "mean",
        "std",
        "peak_day",
        "slope",
        "early_mean",
        "late_mean",
        "net_change",
    ],
}

TARGET = "group"
SIGNALS = ["VOC", "WVF"]

for signal in SIGNALS:
    subset = df[df["signal"] == signal].copy()

    y = subset[TARGET].map({
        "control": 0,
        "infected": 1,
    })

    print(f"\nSIGNAL: {signal}\n")

    for model_name, features in FEATURE_SETS.items():
        X = subset[features]

        model = Pipeline([
            ("scaler", StandardScaler()),
            ("classifier", LogisticRegression(
                class_weight="balanced",
                max_iter=1000,
                C=1.0,
            )),
        ])

        predictions = cross_val_predict(
            model,
            X,
            y,
            cv=LeaveOneOut(),
            method="predict",
        )

        print(f"\n MODEL: {model_name} ")
        print(f"Features: {features}")

        print(
            f"Accuracy: "
            f"{accuracy_score(y, predictions):.4f}"
        )

        print(
            f"Balanced accuracy: "
            f"{balanced_accuracy_score(y, predictions):.4f}"
        )

        print("\nConfusion matrix:")
        print(confusion_matrix(y, predictions, labels=[0, 1]))

        print("\nClassification report:")
        print(
            classification_report(
                y,
                predictions,
                labels=[0, 1],
                target_names=["control", "infected"],
                zero_division=0,
            )
        )

print("\n--- MISCLASSIFIED CASES ---")

for signal in SIGNALS:
    subset = df[df["signal"] == signal].copy()

    y = subset["group"].map({
        "control": 0,
        "infected": 1,
    })

    print(f"\nSIGNAL: {signal}")

    for model_name, features in FEATURE_SETS.items():
        X = subset[features]

        model = Pipeline([
            ("scaler", StandardScaler()),
            ("classifier", LogisticRegression(
                class_weight="balanced",
                max_iter=1000,
                alpha=1.0,
            )),
        ])

        predictions = cross_val_predict(
            model, X, y, cv=LeaveOneOut()
        )

        wrong = subset.loc[
            predictions != y.to_numpy(),
            ["series_id", "group", "mean"]
        ].copy()

        print(f"\n{model_name}:")
        if wrong.empty:
            print("No misclassified cases.")
        else:
            print(wrong.to_string(index=False))
            
print("\nTemporal experiment complete.")
