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
    print(f"\n=== {label}: INFECTED ===")

    cols = [f"inf_{prefix}_day_{day}" for day in range(0, 31, 3)]
    x = d[cols].apply(pd.to_numeric, errors="coerce").iloc[:15]

    max_row, max_col = x.stack().idxmax()

    print(
        f"Maximum: row={max_row}, "
        f"day={max_col}, "
        f"value={x.loc[max_row, max_col]:.4f}"
    )

    print("\nIndividual trajectories:")
    for i, values in x.iterrows():
        print(
            f"row {i:02}: "
            + " | ".join(f"{v:.3f}" for v in values)
        )

print("\nRow indices are provisional, not verified animal IDs.")
