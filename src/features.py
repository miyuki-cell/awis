
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]

INPUT = ROOT / "data/processed/northwestern/northwestern_longitudinal.csv"
OUTPUT = ROOT / "data/processed/northwestern/northwestern_features.csv"

df = pd.read_csv(INPUT)

records = []

for (series_id, group, signal), subset in df.groupby(
    ["series_id", "group", "signal"]
):
    subset = subset.sort_values("day")

    days = subset["day"].to_numpy(dtype=float)
    values = subset["value"].to_numpy(dtype=float)

    # Require a complete series for this first experiment.
    if np.isnan(values).any():
        print(f"Skipping incomplete series: {series_id}, {signal}")
        continue

    early = subset[subset["day"].between(0, 9)]["value"]
    late = subset[subset["day"].between(21, 30)]["value"]

    slope = np.polyfit(days, values, 1)[0]

    features = {
        "series_id": series_id,
        "group": group,
        "signal": signal,

        "mean": np.mean(values),
        "std": np.std(values, ddof=1),
        "min": np.min(values),
        "max": np.max(values),
        "range": np.ptp(values),

        "peak_day": days[np.argmax(values)],
        "slope": slope,
        "auc": np.trapezoid(values, days),

        "early_mean": early.mean(),
        "late_mean": late.mean(),

        "net_change": values[-1] - values[0],
    }

    records.append(features)

result = pd.DataFrame(records)

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
result.to_csv(OUTPUT, index=False)

print(" FEATURE EXTRACTION COMPLETE ")
print(f"Output: {OUTPUT}")
print(f"Feature rows: {len(result)}")
print(f"Columns: {len(result.columns)}")

print("\n GROUP COUNTS ")
print(
    result.groupby(["signal", "group"])
    .size()
)

print("\n FEATURE PREVIEW ")
print(result.head(10).to_string(index=False))

print("\n MISSING VALUES ")
print(result.isna().sum())
