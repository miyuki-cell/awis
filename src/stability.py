from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]

INPUT = (
    ROOT
    / "data/processed/northwestern/northwestern_longitudinal.csv"
)

df = pd.read_csv(INPUT)

for signal in ["VOC", "WVF"]:

    subset = df[
        (df["signal"] == signal) &
        (df["day"] == 3)
    ].copy()

    print(f"\nSIGNAL: {signal}\n")

    control = subset[
        subset["group"] == "control"
    ].copy()

    infected = subset[
        subset["group"] == "infected"
    ].copy()

    print("\nFull dataset separation:")

    print(
        "Control max:",
        round(control["value"].max(), 4)
    )

    print(
        "Infected min:",
        round(infected["value"].min(), 4)
    )

    print("\nLeave-one-out range stability:")

    results = []

    for _, removed in subset.iterrows():

        remaining = subset[
            subset["series_id"] != removed["series_id"]
        ]

        c = remaining[
            remaining["group"] == "control"
        ]["value"]

        i = remaining[
            remaining["group"] == "infected"
        ]["value"]

        separated = c.max() < i.min()

        results.append({
            "removed": removed["series_id"],
            "group": removed["group"],
            "separated": separated,
        })

    result = pd.DataFrame(results)

    print(result.to_string(index=False))

    print(
        "\nSeparations maintained:",
        result["separated"].sum(),
        "/",
        len(result),
    )

print("\nStability experiment complete.")
