from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / "data/processed/northwestern/northwestern_longitudinal.csv"

df = pd.read_csv(INPUT)

for signal in ["VOC", "WVF"]:
    print(f"\nSIGNAL: {signal} | DAY 3\n")

    subset = df[
        (df["signal"] == signal) &
        (df["day"] == 3)
    ]

    for group in ["control", "infected"]:
        values = subset.loc[
            subset["group"] == group, "value"
        ]

        print(f"\n{group.upper()}")
        print(f"Count: {len(values)}")
        print(f"Min: {values.min():.4f}")
        print(f"Max: {values.max():.4f}")
        print(f"Median: {values.median():.4f}")
        print(f"Values: {values.round(4).tolist()}")

    control = subset.loc[
        subset["group"] == "control", "value"
    ]

    infected = subset.loc[
        subset["group"] == "infected", "value"
    ]

    overlap = not (
        control.max() < infected.min()
        or infected.max() < control.min()
    )

    print(f"\nRange overlap: {overlap}")

print("\nVerification complete.")
