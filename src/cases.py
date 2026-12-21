from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / "data/processed/northwestern/northwestern_longitudinal.csv"

df = pd.read_csv(INPUT)

cases = {
    "VOC": ["inf_01", "inf_04", "inf_05"],
    "WVF": ["inf_08"],
}

for signal, series_ids in cases.items():
    subset = df[df["signal"] == signal]

    print(f"\nSIGNAL: {signal}\n")

    pivot = subset.pivot(
        index="day",
        columns="series_id",
        values="value"
    )

    groups = subset.groupby(["group", "day"])["value"].median()

    for series_id in series_ids:
        print(f"\n {series_id} ")

        case_values = pivot[series_id]

        report = pd.DataFrame({
            "case_value": case_values,
            "control_median": [
                groups.loc[("control", day)]
                for day in case_values.index
            ],
            "infected_median": [
                groups.loc[("infected", day)]
                for day in case_values.index
            ],
        })

        print(report.round(4).to_string())

print("\nCase inspection complete.")
