from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]

d = pd.read_excel(
    ROOT / "data/raw/northwestern/wound_gas_flux.xlsx",
    header=1
)

for group in ["ctrl", "inf"]:
    for prefix, label in [
        ("norm_vf", "VOC"),
        ("norm_wvf", "WVF")
    ]:
        cols = [
            f"{group}_{prefix}_day_{day}"
            for day in range(0, 31, 3)
        ]

        print(f"\n=== {group.upper()} {label} ===")

        row_sets = {}
        for day, col in zip(range(0, 31, 3), cols):
            valid = pd.to_numeric(
                d[col], errors="coerce"
            ).dropna()

            row_sets[day] = set(valid.index)
            print(f"Day {day:2}: rows={sorted(valid.index.tolist())}")

        common = set.intersection(*row_sets.values())
        print("Rows present at ALL days:", sorted(common))

# Locate the largest VOC infected value
col = "inf_norm_vf_day_12"
x = pd.to_numeric(d[col], errors="coerce")
idx = x.idxmax()

print("\n=== VOC MAXIMUM ===")
print(f"Row index: {idx}")
print(f"Value: {x.loc[idx]}")
