from pathlib import Path
import pandas as pd
from scipy.stats import mannwhitneyu

ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / "data/processed/northwestern/northwestern_features.csv"

df = pd.read_csv(INPUT)

features = [
    "mean",
    "std",
    "min",
    "max",
    "range",
    "peak_day",
    "slope",
    "auc",
    "early_mean",
    "late_mean",
    "net_change",
]

print(" EXPLORATORY GROUP COMPARISON ")

for signal in ["VOC", "WVF"]:
    subset = df[df["signal"] == signal]

    control = subset[subset["group"] == "control"]
    infected = subset[subset["group"] == "infected"]

    print(f"SIGNAL: {signal}")
    print(f"Control n={len(control)} | Infected n={len(infected)}")

    results = []

    for feature in features:
        x = control[feature].dropna()
        y = infected[feature].dropna()

        test = mannwhitneyu(
            x, y,
            alternative="two-sided",
            method="auto"
        )

        # Rank-biserial correlation.
        effect = 1 - (2 * test.statistic) / (len(x) * len(y))

        results.append({
            "feature": feature,
            "control_median": x.median(),
            "infected_median": y.median(),
            "median_difference": y.median() - x.median(),
            "rank_biserial": effect,
            "p_value": test.pvalue,
        })

    report = pd.DataFrame(results)

    print(
        report.round(4).to_string(index=False)
    )

print("\nIMPORTANT:")
print("- Exploratory analysis only.")
print("- Small sample size: 5 control vs 15 infected.")
print("- P-values are not clinical evidence.")
print("- Series identity is provisional.")
