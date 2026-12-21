from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]

f = ROOT / "data/raw/northwestern/wound_gas_flux.xlsx"
d = pd.read_excel(f, header=1)

cols = [
    "inf_norm_vf_hs",
    *[f"inf_norm_vf_day_{i}" for i in range(0, 31, 3)],
    "inf_norm_wvf_hs",
    *[f"inf_norm_wvf_day_{i}" for i in range(0, 31, 3)],
]

for c in cols:
    if c in d:
        x = d[c].dropna()
        print(f"{c:25} n={len(x):2}  values={x.round(3).tolist()}")
