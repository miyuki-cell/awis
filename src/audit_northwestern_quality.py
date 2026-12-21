from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]

d = pd.read_excel(
    ROOT / "data/raw/northwestern/wound_gas_flux.xlsx",
    header=1
)

for prefix, label in [
    ("norm_vf", "VOC"),
    ("norm_wvf", "WVF")
]:
    print(f"\n=== {label} QUALITY AUDIT ===")

    for group in ["ctrl", "inf"]:
        cols = [
            f"{group}_{prefix}_day_{day}"
            for day in range(0, 31, 3)
        ]

        x = d[cols].apply(pd.to_numeric, errors="coerce")

        print(
            f"{group}: rows={len(x)}, "
            f"total_missing={x.isna().sum().sum()}, "
            f"total_valid={x.notna().sum().sum()}"
        )

        print(
            f"  min={x.min().min():.4f}, "
            f"max={x.max().max():.4f}"
        )

        print(
            "  missing_by_day:",
            x.isna().sum().to_dict()
        )
