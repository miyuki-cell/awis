from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]

d = pd.read_excel(
    ROOT / "data/raw/northwestern/wound_gas_flux.xlsx",
    header=1
)

for name, prefix in [
    ("VOC", "norm_vf"),
    ("WVF", "norm_wvf")
]:
    print(f"\n=== {name} ===")
    for day in range(0, 31, 3):
        results = []
        for group in ["ctrl", "inf"]:
            col = f"{group}_{prefix}_day_{day}"
            if col not in d:
                continue
            x = pd.to_numeric(d[col], errors="coerce").dropna()
            results.append(
                f"{group}: n={len(x)}, "
                f"median={x.median():.3f}, "
                f"IQR={x.quantile(.75)-x.quantile(.25):.3f}"
            )
        print(f"Day {day:2}: " + " | ".join(results))
