from pathlib import Path
import pandas as pd
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import LeaveOneOut, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    confusion_matrix,
    classification_report,
)

ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / "data/processed/northwestern/northwestern_features.csv"

df = pd.read_csv(INPUT)

loo = LeaveOneOut()

for signal in ["VOC", "WVF"]:
    subset = df[df["signal"] == signal].copy()

    X = subset[["mean"]]
    y = subset["group"]

    print(f"SIGNAL: {signal}")

    models = {
        "Dummy": DummyClassifier(strategy="most_frequent"),
        "Logistic Regression": make_pipeline(
            StandardScaler(),
            LogisticRegression(
                class_weight="balanced",
                random_state=42
            )
        )
    }

    for name, model in models.items():
        predictions = cross_val_predict(
            model,
            X,
            y,
            cv=loo
        )

        print(f"\n{name}")
        print(f"Accuracy: {accuracy_score(y, predictions):.4f}")
        print(
            "Balanced accuracy: "
            f"{balanced_accuracy_score(y, predictions):.4f}"
        )

        print("\nConfusion matrix:")
        print(confusion_matrix(
            y,
            predictions,
            labels=["control", "infected"]
        ))

        print("\nClassification report:")
        print(classification_report(
            y,
            predictions,
            labels=["control", "infected"],
            zero_division=0
        ))
