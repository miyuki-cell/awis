from pathlib import Path

import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import LeaveOneOut, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]

INPUT = ROOT / "data/processed/northwestern/northwestern_longitudinal.csv"
OUTPUT = ROOT / "reports/day3_predictions.csv"

df = pd.read_csv(INPUT)

results = []

for signal in ["VOC", "WVF"]:

    subset = df[
        (df["signal"] == signal) &
        (df["day"] == 3)
    ].copy().reset_index(drop=True)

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
        model, X, y, cv=LeaveOneOut()
    )

    probabilities = cross_val_predict(
        model,
        X,
        y,
        cv=LeaveOneOut(),
        method="predict_proba",
    )[:, 1]

    for idx, row in subset.iterrows():
        results.append({
            "signal": signal,
            "series_id": row["series_id"],
            "actual": row["group"],
            "day3_value": row["value"],
            "predicted": (
                "infected" if predictions[idx] == 1
                else "control"
            ),
            "prob_infected": probabilities[idx],
            "correct": predictions[idx] == y.iloc[idx],
        })

result = pd.DataFrame(results)

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
result.to_csv(OUTPUT, index=False)

for signal in ["VOC", "WVF"]:
    print(f"\n {signal} ")

    subset = result[result["signal"] == signal]

    print(
        subset[
            [
                "series_id",
                "actual",
                "day3_value",
                "predicted",
                "prob_infected",
                "correct",
            ]
        ].to_string(index=False)
    )

    print(
        "\nCorrect:",
        subset["correct"].sum(),
        "/",
        len(subset),
    )

print(f"\nSaved to: {OUTPUT}")