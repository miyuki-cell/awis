
from pathlib import Path

import numpy as np
import pandas as pd

from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import LeaveOneOut, cross_val_predict

from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    confusion_matrix,
    recall_score,
)

ROOT = Path(__file__).resolve().parents[1]

INPUT = (
    ROOT
    / "data/processed/northwestern/northwestern_longitudinal.csv"
)

df = pd.read_csv(INPUT)

CUTOFFS = [3, 6, 9, 12]
SIGNALS = ["VOC", "WVF"]


def extract_features(series, cutoff):
    data = series[series["day"] <= cutoff].sort_values("day")

    days = data["day"].to_numpy(dtype=float)
    values = data["value"].to_numpy(dtype=float)

    if len(values) < 2:
        raise ValueError("At least two observations are required.")

    slope = np.polyfit(days, values, 1)[0]

    peak_index = np.argmax(values)

    return {
        "mean": np.mean(values),
        "std": np.std(values, ddof=1),
        "peak_day": days[peak_index],
        "slope": slope,
        "net_change": values[-1] - values[0],
    }


def build_dataset(signal, cutoff):
    subset = df[df["signal"] == signal]

    records = []

    for series_id, series in subset.groupby("series_id"):
        first = series.iloc[0]

        features = extract_features(series, cutoff)

        records.append({
            "series_id": series_id,
            "group": first["group"],
            **features,
        })

    return pd.DataFrame(records)


FEATURES = [
    "mean",
    "std",
    "peak_day",
    "slope",
    "net_change",
]


for signal in SIGNALS:

    print(f"SIGNAL: {signal}")
    
    for cutoff in CUTOFFS:

        data = build_dataset(signal, cutoff)

        X = data[FEATURES]

        y = data["group"].map({
            "control": 0,
            "infected": 1,
        })

        model = Pipeline([
            ("scaler", StandardScaler()),
            ("classifier", LogisticRegression(
                class_weight="balanced",
                max_iter=1000,
                alpha=1.0,
            )),
        ])

        predictions = cross_val_predict(
            model,
            X,
            y,
            cv=LeaveOneOut(),
        )

        accuracy = accuracy_score(y, predictions)

        balanced = balanced_accuracy_score(
            y,
            predictions,
        )

        infected_recall = recall_score(
            y,
            predictions,
            pos_label=1,
        )

        matrix = confusion_matrix(
            y,
            predictions,
            labels=[0, 1],
        )

        print(f"\n CUTOFF: DAY {cutoff} ")
        print(f"Observations per series: {cutoff // 3 + 1}")
        print(f"Accuracy: {accuracy:.4f}")
        print(f"Balanced accuracy: {balanced:.4f}")
        print(f"Infected recall: {infected_recall:.4f}")

        print("Confusion matrix:")
        print(matrix)

print("\nEarly detection experiment complete.")
