from pathlib import Path
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    confusion_matrix,
    classification_report,
)
from sklearn.model_selection import LeaveOneOut, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]

INPUT = (
    ROOT
    / "data/processed/northwestern/northwestern_longitudinal.csv"
)

df = pd.read_csv(INPUT)

DAY = 3

print("AWIS DAY 3 BASELINE EXPERIMENT")

for signal in ["VOC", "WVF"]:

    subset = df[
        (df["signal"] == signal) &
        (df["day"] == DAY)
    ].copy()

    X = subset[["value"]]
    y = subset["group"].map({
        "control": 0,
        "infected": 1,
    })

    model = make_pipeline(
        StandardScaler(),
        LogisticRegression(
            class_weight="balanced",
            max_iter=1000,
        ),
    )

    predictions = cross_val_predict(
        model,
        X,
        y,
        cv=LeaveOneOut(),
    )

    print(f"\nSIGNAL: {signal} | DAY: {DAY}\n")

    print("Samples:", len(subset))

    print(
        "Accuracy:",
        round(accuracy_score(y, predictions), 4),
    )

    print(
        "Balanced accuracy:",
        round(balanced_accuracy_score(y, predictions), 4),
    )

    print("\nConfusion matrix:")
    print(
        confusion_matrix(
            y,
            predictions,
            labels=[0, 1],
        )
    )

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

print("\nCOMBINED VOC + WVF:")
print("Skipped: individual animal pairing has not been verified.")

print("\nExperiment complete.")
